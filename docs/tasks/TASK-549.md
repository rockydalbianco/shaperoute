# TASK-549 — Lo sci: la mappa della stagione, le giornate con numeri e foto, la scheda della stazione

**Stato**: Done · 2026-12-05 · parti A–G in `main` (ultime: G2 #1995 e la
correzione #1998); restano l'OTA 35 e la prova sul telefono
**Fase**: 5 · **Branch**: `docs/TASK-549-part-0` (parte 0); i rami del
codice si decidono con la lista dei file
**ADR**: ADR-0433 · **Migrazione**: `0099` per la parte C (dal Coordinatore),
un'altra per la G · numeri dal Coordinatore (fork 3), 2026-12-03
**Dipende da**: TASK-429 (la modalità sci), TASK-406 (le stazioni),
TASK-462 (il calendario delle attività). Non li riapre: ne riusa pagine e
rotte.
**Origine**: richiesta diretta dell'utente del 2026-12-03, fuori dai tre
filoni (scelta sua).

## Obiettivo

Parole dell'utente, 2026-12-03:

1. «Nella sezione sci aggiungi la mappa dove hai sciato quest'anno».
2. «Cerca anche i loghi delle varie località sciistiche».
3. «Non ci sono proprio tutte» (le località).
4. «Dammi te dei suggerimenti per ampliare la scheda».
5. «Nella sezione calendario dello sci aggiungi tutte le attività fatte di
   sci con le varie statistiche e foto se si entra».
6. «Aggiungi anche après-ski: quante birre, Jäger bomb… ho bevuto» e poi
   «après-ski sì/no e voto alla giornata».

## Com'è oggi (letto su `main` `2cb40924`)

- **«Giornate»** (`skimode/SkiDaysPage.tsx`) elenca i **post** del profilo
  con attività `skiing`: una giornata registrata e non pubblicata non c'è.
  Ogni riga dice giorno, paese, km e tempo; niente dislivello, discese,
  stazione, foto. Tutte le giornate, pubblicate o no, sono già in
  `GET /me/activity-calendar` (TASK-462, dalla tabella `runs`).
- **La stagione** (`SkiSeason.tsx`, `GET /me/ski-season`) dà solo le somme
  (giornate, dislivello, km, discese, risalite, velocità massima, tempo):
  non dice in quali stazioni. La stazione di ogni giornata è già salvata
  (`ski_days.resort_id`, TASK-406 D1).
- **Le stazioni** vengono da OpenSkiData (`resort_import.py`, 4768 righe
  all'import del 2026-11-06). Tre limiti, non ancora misurati:
  1. l'import tiene solo `status == "operating"`: una stazione senza stato
     dichiarato è scartata come una chiusa;
  2. la ricerca per nome è un `ILIKE` semplice (`ski_resorts.py`,
     `resorts_named`): «Solden» non trova «Sölden», e non si cerca per
     paese, comprensorio o nome commerciale;
  3. «vicino a te» si ferma a 50 (`MAX_FOUND`).
- **I loghi**: OpenSkiData non ne ha. Su Wikidata ha un logo (P154) 23
  stazioni su 1971 (SPARQL del 2026-12-03): non esiste una fonte libera.
  I loghi sono marchi delle stazioni (App Store, regola 5.2).
- **La scheda della stazione** (`ski/ResortPage.tsx`): nome, regione,
  impianti, km per difficoltà, quote, sito, meteo valle e cima a 24 ore,
  neve segnata dai membri, giornate dei membri, «Follow».

## La proposta (bozza mostrata all'utente il 2026-12-03, in chat)

### 1. «Giornate»: la mappa della stagione e tutte le giornate

- In cima, sotto i totali, la mappa **«dove hai sciato»**: un segnaposto
  per ogni stazione sciata nella stagione, col numero di giornate; sotto,
  una riga «3 stazioni · 8 giornate · 21.400 m». Toccato un segnaposto,
  l'elenco si ferma alle giornate di quella stazione.
- Sotto, **tutte** le giornate di sci, anche non pubblicate (con la
  dicitura «Non pubblicata»), ognuna con stazione, neve, tempo,
  dislivello, discese, velocità massima e le miniature delle foto.
- Tre viste: elenco, mese (la griglia del calendario di TASK-462),
  tutte le stazioni.
- Entrando in una giornata: le foto in grande, oltre a «Riepilogo ·
  Mappa · Discese» che ci sono già.

### 2. La scheda della stazione, ampliata (suggerimenti, in ordine di valore)

1. **La tua storia qui**: giornate, dislivello, discese in quella stazione.
2. **Quanto ne hai sciata**: piste e impianti fatti sul totale, con quelli
   che mancano (il server dà già il nome a ogni tratto).
3. **Mappa di piste e impianti**, con evidenziati quelli già fatti.
4. **Meteo e neve prevista a 7 giorni** invece di 24 ore (MET Norway).
5. **Classifica della stagione** fra chi segui, in quella stazione.

### 3. La stagione (suggerimenti)

Confronto con la stagione scorsa, traguardi (10 giornate, 10.000 m), una
cartolina di fine stagione con la mappa, da condividere.

### 4. Le località mancanti

Ricerca senza accenti e per paese o comprensorio; le stazioni senza stato
tenute se hanno piste e impianti; più di 50 «vicino a te» a pagine. Prima
si misura: serve il file `ski_areas.geojson` di OpenSkiData (21 MB, col sì
dell'utente al download) o i nomi che l'utente non ha trovato.

### 5. I loghi

Scelta dell'utente, non delegata. Tre strade:

- **A (proposta)**: un segno MuW per ogni stazione (iniziali su un colore
  dei token, con la bandiera); i loghi veri solo dove la stazione dà un
  permesso scritto.
- **B**: l'icona del sito di ogni stazione, presa dal server una volta per
  import: marchi d'altri senza licenza, rischio in revisione Apple.
- **C**: una lista fatta a mano delle stazioni più grandi, col permesso
  chiesto a ognuna.

Il Coordinatore (2026-12-03) è per A: niente loghi scaricati da siti terzi
senza licenza.

### 6. Fine giornata: après-ski e voto (richiesta del 2026-12-03)

A fine giornata, dove oggi si sceglie la neve (`screens/SnowFinishCard`,
`ski/DayChoices`; sul server `PUT /me/activities/{key}/ski`), due scelte in
più, tutte e due facoltative:

- **Voto alla giornata**: da 1 a 5 stelle. Si vede sulla riga della
  giornata in «Giornate»; nella stagione la media e la giornata migliore.
- **Après-ski**: sì o no. Con «sì», un contatore per bevanda (birra, vino
  o vin brulé, spritz, bombardino, shot, Jäger bomb…: l'elenco e i nomi si
  approvano coi testi). Nella giornata si vede il conto; nella stagione il
  totale delle serate e delle bevande.

Da decidere con l'utente (domanda 7):

- **chi lo vede**: proposta, solo tu; nel post solo se lo scegli, spento
  di partenza;
- **dove sta**: sul server con la giornata (serve per i totali della
  stagione e per ritrovarlo su un altro telefono): campi nuovi, una
  migrazione e una riga nella privacy; oppure solo sul telefono, come il
  diario di «Alimentazione»;
- **niente gara sulle bevande**: nessuna classifica fra amici e nessun
  traguardo sul bere; un conto neutro;
- **la classificazione d'età sugli store**: con riferimenti all'alcol la
  scheda dell'app va dichiarata di nuovo (App Store e Google Play): un
  passo dell'utente, col suo sì.

Più avanti, se serve: le calorie delle bevande in «Alimentazione»
(TASK-489), che oggi non ha bevande alcoliche.

### Fuori dalla proposta

Lo stato in tempo reale di piste e impianti (aperti o chiusi): non c'è una
fonte libera.

## Domande all'utente (una alla volta)

1. La mappa della stagione e le giornate, come nella bozza 1 —
   **risposta il 2026-12-03**.
2. I loghi: A, B o C — **risposta il 2026-12-03**.
3. Quali suggerimenti della scheda e della stagione entrano nella prima
   versione — **risposta il 2026-12-03**.
4. Il download di `ski_areas.geojson` per misurare le località mancanti (o
   i nomi che non ha trovato) — **«Sì, scarica» il 2026-12-03**: la misura
   è qui sotto.
5. Assorbire qui la parte E di TASK-429 («la grafica nuova delle
   stazioni», oggi fra le idee «In attesa») — **«Sì, dentro 549» il
   2026-12-03**.
6. I testi nuovi, in inglese con l'italiano — per la parte D **«Sì,
   così» il 2026-12-03** (i 14 testi qui sotto); quelli di E, F e G si
   chiedono con le loro parti.
7. Après-ski e voto: la scala del voto, l'elenco delle bevande, chi lo
   vede, dove sta, la classificazione d'età — **risposta il 2026-12-03**
   (dove sta e chi lo vede; l'elenco delle bevande coi testi).

8. La classifica dell'après-ski: che cosa conta (serate o bevande) —
   **risposta il 2026-12-03**.

## La misura delle località mancanti (2026-12-03)

`ski_areas.geojson` scaricato il 2026-12-03 (21,4 MB) in
`out/TASK-549/source/` del checkout principale; i conti con
`out/TASK-549/measure.py` e `near.py`, i risultati in `result.txt` e
`near.txt`. Niente letto dal server.

| Cosa | Numero |
|---|---|
| Aree nella fonte | 12.463 |
| Tenute dal filtro di oggi (in funzione, discesa, con un nome) | 4.849 (erano 4.768 all'import del 2026-11-06); Italia 257 |
| Scartate perché senza stato, ma con nome, impianti e piste | 67 (Italia 1) |
| Scartate perché senza nome, in funzione e da discesa | 882; con 3 impianti o più 87 (Italia 6: fra queste il Monte Amiata con 9 impianti e la Majelletta con 6) |
| Nomi tenuti con accenti o lettere non latine | 1.125 (216 fra Austria, Svizzera, Germania, Francia, Italia) |

**La causa principale non è l'import: è la ricerca.** Di 44 nomi noti
provati, 9 oggi non trovano niente e 3 solo scrivendo gli accenti; le
stazioni ci sono, ma col nome che ha la fonte, non col paese:

| Si cerca | Nella fonte è |
|---|---|
| Madonna di Campiglio | «Campiglio Dolomiti di Brenta» |
| Canazei | «Belvedere - Col Rodella - Passo Pordoi» |
| Moena | «Ski Area Alpe Lusia» |
| Obereggen, Pampeago | «Latemar Dolomites» |
| Passo Brocon | «Lagorai» |
| Sella Ronda, Sankt Anton, 3 Vallees | nessun nome così («St. Anton/St. Christoph/Stuben», «Les Trois Vallées») |
| Solden, Val d'Isere, Trois Vallees | «Sölden», «Tignes - Val d'Isère», «Les Trois Vallées»: solo con gli accenti |

Cosa si fa (scelte tecniche, da registrare in ADR-0433):

1. **la ricerca senza accenti**, parola per parola (ogni parola scritta
   deve stare nel nome, in qualunque ordine);
2. **la ricerca per luogo**: quando il testo è un paese («Canazei»,
   «Moena») e i nomi non bastano, si cerca il luogo e si danno le stazioni
   più vicine, dicendolo («Near Canazei»);
3. **le aree senza nome con 3 impianti o più** (87) entrano col nome del
   luogo dove stanno; **quelle senza stato con impianti e piste** (67)
   entrano;
4. **un import nuovo** a inizio stagione: la fonte ha 81 stazioni tenute in
   più di novembre. Il passo sul server è dell'utente.

## Scelte dell'utente

- 2026-12-03, domanda 1: «Sì, così». «Giornate» ha in cima la mappa «dove
  hai sciato» (un segnaposto per stazione col numero di giornate e la riga
  dei totali) e sotto tutte le giornate di sci, anche non pubblicate, con
  stazione, neve, tempo, dislivello, discese, velocità massima e le
  miniature delle foto; le viste elenco, mese e tutte le stazioni;
  entrando in una giornata le foto in grande. I testi si approvano a parte
  (domanda 6).
- 2026-12-03, domanda 2: «Icone dai siti» (la strada B), scelta
  dell'utente dopo aver letto il rischio (marchi d'altri senza licenza,
  regola 5.2 di Apple, il parere contrario del Coordinatore). Come si fa,
  per tenere basso il rischio:
  - l'icona è quella che il sito ufficiale della stazione dichiara per sé
    (`apple-touch-icon`, poi l'icona del sito), dal `website` di
    OpenSkiData; la prende il **server** una volta per import, la tiene in
    copia sua, e l'app la legge solo dal server di MuW;
  - piccola, accanto al nome, solo per dire quale stazione è: mai come
    grafica dell'app, nelle immagini degli store o nei post condivisi;
  - senza icona, troppo piccola o generica: il segno MuW (iniziali e
    bandiera), che resta per tutte le altre;
  - un interruttore per stazione sul server: a una richiesta della
    stazione l'icona si toglie senza una versione nuova dell'app; un
    interruttore generale le spegne tutte (se Apple le contesta);
  - il passo sul server che le scarica è dell'utente, col suo sì.
- 2026-12-03, domanda 3: prima «Sì, queste tre», subito corretta in
  **«tutte e 5»**. Nella prima versione della scheda della stazione
  entrano tutti e cinque gli ampliamenti: la tua storia qui, «quanto ne
  hai sciata» (piste e impianti fatti sul totale, con quelli che mancano),
  la mappa di piste e impianti con quelli già fatti, meteo e neve prevista
  a 7 giorni, la classifica della stagione fra chi segui. I suggerimenti
  della stagione (confronto con la scorsa, traguardi, cartolina) restano
  per una seconda versione.
- 2026-12-03, domanda 7: «Solo sul telefono». Il voto alla giornata (1–5
  stelle) e l'après-ski (sì/no, un contatore per bevanda) restano sul
  telefono, come il diario di «Alimentazione»: non vanno al server, non
  entrano nel post, nessun altro li vede; i totali della stagione li fa il
  telefono; cambiando telefono si perdono. Nessuna migrazione per questo.
  Resta dell'utente la classificazione d'età sugli store (riferimenti
  all'alcol).
- 2026-12-03, aggiunta dell'utente alla domanda 7: «visibili solo a te ma
  se vuoi puoi condividerli o rendere il profilo pubblico o solo ad alcuni
  amici… e fare una classifica anche». Quindi: **di partenza** restano sul
  telefono e li vedi solo tu; **se scegli di condividerli**, voto e
  après-ski di quella giornata vanno al server con la giornata (una
  migrazione, una riga nella privacy, un passo sul server) e li vede chi
  vede il post. Da chiudere:
  - **a chi**: il post ha già «Everyone», «Followers», «Only me»
    (`VISIBILITIES`); «solo ad alcuni amici» oggi non esiste per nessun
    post: proposta, un task a parte, perché tocca tutti i post;
  - **la classifica** (domanda 8): fra chi condivide. Proposta: conta le
    serate di après-ski e il voto, **non il numero di bevande**: la regola
    1.4.3 di Apple vieta le app che spingono a bere molto, e una gara a
    chi beve di più rischia il rifiuto in revisione.
- 2026-12-03, domanda 8: «Sì, le serate». La classifica, fra chi sceglie
  di condividere, conta le serate di après-ski e il voto delle giornate;
  il numero di bevande non fa graduatoria: si vede solo nella giornata
  condivisa. «Solo ad alcuni amici» resta proposto come task a parte.
- 2026-12-03, domanda 5 (portata dal Coordinatore): «Sì, dentro 549». La
  parte E di TASK-429, la grafica nuova delle Stazioni (le schede di «Your
  resorts» col meteo), entra qui, nella parte F. TASK-429 resta com'è (il
  suo file non si tocca); la voce «429 E» fra le idee «In attesa» di
  `STATUS.md` la toglie il Coordinatore.

- 2026-12-03, domanda 6 per la parte D (portata dal Coordinatore): «Sì,
  così». I testi della pagina «Giornate», inglese → italiano:
  «Where you skied» → «Dove hai sciato»; «{count} resort(s)» → «{count}
  stazione/stazioni»; «{count} day(s)@@ski» → «{count} giornata/giornate»;
  «Show all resorts» → «Mostra tutte le stazioni»; «No resort yet: choose
  one at the end of a day to see it here.» → «Ancora nessuna stazione:
  sceglila a fine giornata per vederla qui.»; «Map of the resorts you
  skied this season» → «Mappa delle stazioni dove hai sciato in questa
  stagione»; «List» → «Elenco»; «No days on the snow this month.» →
  «Nessuna giornata sulla neve in questo mese.»; «Not published» → «Non
  pubblicata»; «No resort» → «Senza stazione»; «{count} photo(s)» →
  «{count} foto»; «No photos: a day keeps them only with a post others can
  see.» → «Nessuna foto: una giornata le tiene solo con un post che vedono
  anche gli altri.»; «Photo {n} of {count}» → «Foto {n} di {count}»;
  «Your days could not load.» → «Le tue giornate non si sono caricate.».

- 2026-12-04, domanda per la parte E (fatta nella sessione della 549, col
  permesso del Coordinatore): «Sì, così». Testi, inglese → italiano:
  «Rate the day» → «Voto alla giornata»; «{count} star(s) of 5» →
  «{count} stella/stelle su 5»; «No rating» → «Senza voto»; «Après-ski» →
  «Après-ski»; «Après-ski: yes/no» → «Après-ski: sì/no»; «One more:
  {drink}» → «Uno in più: {drink}»; «One less: {drink}» → «Uno in meno:
  {drink}»; «Rating and après-ski» → «Voto e après-ski»; «Only on this
  phone: nobody else sees it.» → «Solo su questo telefono: non lo vede
  nessun altro.»; «Average rating» → «Voto medio»; «Best day» → «Giornata
  migliore»; «{count} après-ski evening(s)» → «{count} serata/serate di
  après-ski»; «{count} drink(s)» → «{count} bevanda/bevande». Le bevande:
  Birra, Vino, Vin brulé, Spritz, Bombardino, Shot, Jägerbomb, Cioccolata
  calda, Analcolico. La fascia d'età sugli store resta dell'utente, con un
  sì a parte prima che la E vada al pubblico.

- 2026-12-04, testi della parte F1 (chiesti nella sessione della 549,
  col permesso del Coordinatore): «Sì, così». In cinque lingue: «Near
  {place}» → «Vicino a {place}» (de «In der Nähe von {place}», es «Cerca
  de {place}», fr «Près de {place}»); «No ski resort near {place}.» →
  «Nessuna stazione vicino a {place}.» (de «Kein Skigebiet in der Nähe von
  {place}.», es «No hay estaciones de esquí cerca de {place}.», fr «Aucune
  station de ski près de {place}.»).

## Le parti

Ordine: A → D; B e C → F; E quando si vuole; G per ultima. Ogni parte è un
ramo da `main` e una PR; la lista va al Coordinatore prima del codice.

- **A — server: la stagione per stazione e le giornate.** `GET
  /me/ski-season` dà anche le stazioni della stagione (id, nome,
  posizione, giornate, dislivello), dalle giornate con una stazione
  (`ski_days.resort_id`). Rotta nuova `GET /me/ski-days?from&to`: ogni
  giornata di sci di chi chiede, pubblicata o no, coi suoi numeri
  (dislivello, discese, risalite, velocità massima da `ski_parts`),
  stazione, neve, e il post con le prime foto quando c'è. Nessuna
  migrazione. Le rotte entrano nel router che c'è già (`ski_season_routes`):
  `__main__.py` non si tocca.
- **B — server: la scheda della stazione.** Tre rotte nuove sotto
  `/ski-resorts/{id}`: `mine` (la tua storia lì: giornate, dislivello,
  discese; piste e impianti fatti, dai nomi salvati con ogni giornata,
  `0048`, sul totale di quelli con un nome nel riquadro della stazione, coi
  mancanti); `lines` (le linee di piste e impianti dalle tessere di
  `ski_extract.py` nel riquadro, per la mappa); `board` (la classifica
  della stagione lì: tu e chi segui, sul dislivello delle giornate
  **pubblicate** che chi chiede può vedere). Il meteo dà anche 7 giorni
  (un giorno per riga: minima, massima, neve stimata), da MET Norway come
  oggi. Nessuna migrazione. Serve una riga in `__main__.py` (la cartella
  delle tessere a `install_ski_resorts`).
- **C — server: ricerca, import, icone** (migrazione `0099`, dal
  Coordinatore: la `0098` è di TASK-548 A). La ricerca senza accenti e parola per parola (colonna
  `name_folded`, scritta dall'import); le aree senza stato con impianti e
  piste e quelle senza nome con 3 impianti o più entrano; le icone:
  colonne `icon` e `icon_off`, il comando a mano `resort_icons` che le
  prende dai siti (una per stazione, limiti di peso e di tempo, mai
  dall'API in corsa), `GET /ski-resorts/{id}/icon`, l'interruttore
  generale `SHAPEROUTE_RESORT_ICONS`. Import nuovo e comando delle icone
  sono un passo sul server dell'utente.
- **D — app: «Giornate».** La mappa «dove hai sciato», tutte le giornate
  con numeri e miniature, le viste elenco · mese · stazioni, le foto nella
  giornata aperta. Dopo A sul server. Testi da approvare prima.
- **E — app: voto e après-ski, sul telefono.** A fine giornata le stelle e
  «Après-ski» col contatore per bevanda, in un file del telefono
  (`ski-notes.json`); nella giornata e nei totali della stagione, fatti
  dal telefono. Niente al server. Testi ed elenco delle bevande da
  approvare prima; la classificazione d'età sugli store è dell'utente.
- **F — app: la scheda della stazione e le icone.** I cinque ampliamenti e
  l'icona (o il segno MuW) accanto al nome, nell'elenco e nella scheda;
  la ricerca per luogo («Near Canazei»); la grafica nuova delle Stazioni,
  le schede di «Your resorts» col meteo (la parte E di TASK-429, domanda
  5). Dopo B e C sul server. La sua lista si riscrive al via, con le
  pagine delle Stazioni.
- **G — condividere voto e après-ski, la classifica delle serate.** La
  scelta per giornata, i campi sul server (una migrazione), la riga nella
  privacy (PR a sé, col sì dell'utente), la classifica fra chi condivide
  sulle serate e sul voto. Per ultima; la lista si scrive allora.

## File toccati

Parte 0: `docs/tasks/TASK-549.md`, `docs/STATUS.md` (la voce di questo
task), `docs/DECISIONS.md` (ADR-0433 e la sua riga nell'indice).

Proposta per il Coordinatore (2026-12-03, su `main` `43ff53c4`: #1898 di
TASK-523 G5 è dentro, le pagine dello sci sono libere). I percorsi
dell'app sono sotto `apps/mobile/src/`, quelli del server sotto
`services/api/`.

| Parte | File nuovi | File da cambiare |
|---|---|---|
| A | `shaperoute_api/ski_season_days.py`, `tests/test_ski_season_days.py`, `packages/shared-types/src/skiSeasonDays.ts`, `fixtures/ski-season-days.json`, `test/skiSeasonDays.test.ts` | `shaperoute_api/ski_season.py`, `tests/test_ski_season.py`, `packages/shared-types/src/skiSeason.ts`, `fixtures/ski-season.json`, `docs/API.md` |
| B | `shaperoute_api/ski_resort_mine.py`, `ski_resort_lines.py`, `ski_resort_board.py` coi loro test, `packages/shared-types/src/skiResortMine.ts`, tre fixture, il loro test | `shaperoute_api/ski_resorts_api.py`, `resort_weather.py` coi loro test, `shaperoute_api/__main__.py` (una riga), `packages/shared-types/src/skiResorts.ts`, `fixtures/ski-resort-weather.json`, `docs/API.md` |
| C | `migrations/0099_resort_search_icons.sql`, `shaperoute_api/resort_icons.py`, `tests/test_resort_icons.py` | `shaperoute_api/ski_resorts.py`, `resort_import.py`, `ski_resorts_api.py` coi loro test, `packages/shared-types/src/skiResorts.ts`, `fixtures/ski-resorts.json`, `docs/API.md`, `docs/DATABASE.md`, `.env.example` |
| D | `api/skiSeasonDays.ts`, `skimode/SeasonMap.tsx`, `SkiDayRow.tsx`, `SkiDaysMonth.tsx`, `SkiDayPhotos.tsx` coi loro test | `skimode/SkiDaysPage.tsx`, `SkiSeason.tsx`, `SkiDayPage.tsx`, `api/skiSeason.ts` coi loro test, `social/drawingsDoor.ts` (due voci), i cinque file di `i18n/` |
| E | `ski/dayNotesStore.ts`, `ski/DayRating.tsx`, `ski/ApresSki.tsx`, `skimode/SkiDayNotes.tsx` coi loro test | `ski/DayChoices.tsx`, `screens/SnowFinishCard.tsx`, `skimode/SkiDayPage.tsx`, `SkiDaysPage.tsx`, `SkiSeason.tsx`, `SkiDayRow.tsx` coi loro test, i quattro file di lingua di `i18n/` (approvata dal Coordinatore il 2026-12-04) |
| F | `api/skiResortMine.ts`, `ski/ResortMine.tsx`, `ResortProgress.tsx`, `ResortPistes.tsx`, `ResortBoard.tsx`, `ResortDays.tsx` (meteo a 7 giorni), `ResortIcon.tsx` coi loro test | `ski/ResortPage.tsx`, `ResortList.tsx`, `DayResort.tsx`, `api/skiResorts.ts`, `skimode/SkiResortsPage.tsx` coi loro test, `social/drawingsDoor.ts`, i cinque file di `i18n/` |

File condivisi da concordare: `shaperoute_api/__main__.py` (B),
`social/drawingsDoor.ts` (D, F), `i18n/` (D, E, F: oggi lo toccano le PR
aperte #1900, #1903, #1904), `screens/SnowFinishCard.tsx` (E). Come si
disegna la mappa dentro una pagina (D, F) si vede aprendo
`skimode/useSkiDayMap.ts`: se serve `map/mapPage.ts`, lo chiedo prima.

## Criteri di accettazione

- [x] Ogni domanda ha una risposta scritta in «Scelte dell'utente».
- [x] Ogni parte ha la lista dei file approvata dal Coordinatore e test
  deterministici.
- [x] Nessun logo di terzi nell'app senza la scelta scritta dell'utente.

## Registro

- 2026-12-03: richiesta dell'utente, lettura del codice, bozza in chat,
  domanda 1 chiesta. TASK-549 e ADR-0433 dal Coordinatore (fork 3).
- 2026-12-03: domanda 1 «Sì, così»; chiesta la domanda 2 (i loghi).
- 2026-12-03: l'utente aggiunge après-ski (sì/no, bevande contate) e voto
  alla giornata: sezione 6 della proposta, domanda 7.
- 2026-12-03: domanda 2 «Icone dai siti»; chiesta la domanda 3.
- 2026-12-03: domanda 3 «Sì, queste tre»; chiesta la domanda 7.
- 2026-12-03: domanda 3 corretta dall'utente in «tutte e 5».
- 2026-12-03: domanda 7 «Solo sul telefono»; chiesta la domanda 4.
- 2026-12-03: l'utente aggiunge la condivisione a scelta e una classifica;
  chiesta la domanda 8. La domanda 4 (download) resta da chiedere.
- 2026-12-03: domanda 8 «Sì, le serate»; chiesta la domanda 4.
- 2026-12-03: «Sì, scarica»; misura delle località mancanti fatta e
  scritta qui. Restano le domande 5 e 6.
- 2026-12-03: #1898 (523 G5) in `main`: le pagine dello sci sono libere
  (Coordinatore). Scritte le parti A–G, la lista dei file e ADR-0433.
- 2026-12-03: il Coordinatore dà il via alla parte A (solo server) in
  questa sessione e la migrazione `0099` alla parte C (la `0098` è di
  TASK-548 A). File condivisi (`__main__.py`, `drawingsDoor.ts`, `i18n/`,
  `SnowFinishCard.tsx`) a turno, chiesti quando serve; B, C e oltre
  aspettano il suo via. Le domande su 429 E e sui testi le porta lui
  all'utente, con la mia proposta. Parte A: ramo
  `feat/TASK-549-a-ski-season-days`.
- 2026-12-03: parte A = PR #1909 (`feat/TASK-549-a-ski-season-days`,
  `81939326`): `resorts` in `GET /me/ski-season`, `GET /me/ski-days` nuova;
  i tipi in `skiSeason.ts` (niente `skiSeasonDays.ts`, `index.ts` non
  toccato), `__main__.py` non toccato. 16 test locali verdi. «#1909 pronta»
  al Coordinatore; si unisce da sola a CI verde; poi un passo sul server
  dell'utente. Prossima: B, al via del Coordinatore.
- 2026-12-03: #1909 in `main` (`fffe2a3c`). Parte B = PR #1911
  (`feat/TASK-549-b-resort-page`): `GET /ski-resorts/{id}/mine`, `/lines`,
  `/board` (solo giornate pubblicate che chi chiede vede già, di sé e di
  chi segue, mai attraverso un blocco) e il meteo a 7 giorni; una riga in
  `__main__.py`. In `main` (`c15e89a1`).
- 2026-12-03: parte C = PR #1912 (`feat/TASK-549-c-resort-search-icons`):
  migrazione `0099`, la ricerca senza accenti (`name_folded`), l'import
  con le 67 aree senza stato e le aree senza nome con 3 impianti (nome del
  paese: della fonte, poi Geoapify col solo centro), le icone col comando a
  mano `resort_icons`, `GET /ski-resorts/{id}/icon` e `icon_url` solo con
  `SHAPEROUTE_RESORT_ICONS` acceso (spento di partenza). In `main`
  (`c57dc289`). Sul server, ognuno col sì dell'utente: deploy con la
  `0099`, l'import, le icone (comandi e controlli nel corpo della PR).
- 2026-12-03: domanda 5 «Sì, dentro 549»: la 429 E entra nella parte F.
  Lista della D approvata dal Coordinatore; i testi della D (domanda 6)
  sono con lui per l'utente. Il codice D parte dopo quel sì; gli `i18n`
  dopo #1900 in `main`, in un blocco in coda a ogni file.
- 2026-12-03: testi della D «Sì, così»; via al codice D (ramo
  `feat/TASK-549-d-ski-days-app`). Le foto dal simulatore al turno del
  Coordinatore.
- 2026-12-03/04: parte D in #1918 (mappa, tutte le giornate, Elenco ·
  Mese · Stazioni, foto nella giornata aperta; i crediti della mappa non
  coprono più i punti). Foto dal simulatore con dati finti
  (`out/TASK-549/d-1…d-5.png`); il merge aspetta il sì dell'utente al
  Coordinatore.
- 2026-12-04: lista della E approvata (con `SkiDaysPage.tsx`); testi e
  bevande della E «Sì, così». Il codice E parte dopo il merge della #1918.
- 2026-12-04: #1918 unita (37dab73c). Parte E in #1920 (voto da una a
  cinque stelle, après-ski sì/no e bevande, solo sul telefono in
  `ski-notes.json`; alla fine della giornata, nella giornata aperta, sulle
  righe e nei numeri della stagione). Prima di un OTA pubblico serve il sì
  dell'utente sulla classificazione d'età dello store.
- 2026-12-04: bevande tolte, scelta dell'utente 12-04, privacy: niente
  contatori né testi delle bevande, niente bevande salvate sul telefono;
  restano il voto alla giornata e l'après-ski sì/no (quest'ultimo in
  attesa della risposta dell'utente). La classificazione d'età negli store
  non cambia. #1920 a 6c8bae59.
- 2026-12-04: #1920 unita. La F divisa in tre PR, col via del
  Coordinatore: F1 («Your resorts» a schede col meteo, l'icona o il segno
  MuW, «Vicino a …»), poi F2 (la tua storia, quanto ne hai sciata, 7
  giorni), poi F3 (mappa di piste e impianti, classifica). F1 in #1929.
- 2026-12-04, testi della parte F2 (lista col via del Coordinatore):
  «Sì, così». In cinque lingue: «Your days here» → «Le tue giornate qui»
  (de «Deine Tage hier», es «Tus días aquí», fr «Tes journées ici»); «No
  days here yet: choose this resort at the end of a day.» → «Ancora
  nessuna giornata qui: scegli questa stazione a fine giornata.» (de «Noch
  keine Tage hier: Wähle dieses Skigebiet am Ende eines Tages.», es «Aún
  no hay días aquí: elige esta estación al final de un día.», fr «Pas
  encore de journée ici : choisis cette station à la fin d'une journée.»);
  «Pistes skied» → «Piste fatte» (de «Gefahrene Pisten», es «Pistas
  esquiadas», fr «Pistes skiées»); «Lifts taken» → «Impianti presi» (de
  «Genutzte Lifte», es «Remontes usados», fr «Remontées prises»); «{done}
  of {total}» → «{done} su {total}» (de «von», es «de», fr «sur»); «Still
  to ski» → «Ancora da sciare» (de «Noch zu fahren», es «Por esquiar», fr
  «Encore à skier»); «Next 7 days» → «Prossimi 7 giorni» (de «Nächste 7
  Tage», es «Próximos 7 días», fr «7 prochains jours»). «Ancora da
  sciare» elenca solo le piste mancanti, non gli impianti.
- 2026-12-04: #1929 (F1) e #1937 (F2) unite. Testi della parte F3 (lista
  col via del Coordinatore): «Sì, così». In cinque lingue: «Pistes and
  lifts» → «Piste e impianti» (de «Pisten und Lifte», es «Pistas y
  remontes», fr «Pistes et remontées»); «Skied» → «Già fatte» (de «Schon
  gefahren», es «Ya esquiadas», fr «Déjà skiées»), con la chiave
  `Skied@@pistes` perché «Skied» c'è già per la fine di un'attività sulla
  neve («Sciati»); «Not yet» → «Non ancora» (de «Noch nicht», es «Todavía
  no», fr «Pas encore»); «Map of the resort's pistes and lifts» → «Mappa
  di piste e impianti della stazione» (de «Karte der Pisten und Lifte des
  Skigebiets», es «Mapa de pistas y remontes de la estación», fr «Carte
  des pistes et remontées de la station»); «Season leaderboard» →
  «Classifica della stagione» (de «Saisonrangliste», es «Clasificación de
  la temporada», fr «Classement de la saison»); «You and whom you follow,
  on published days.» → «Tu e chi segui, sulle giornate pubblicate.» (de
  «Du und wem du folgst, an veröffentlichten Tagen.», es «Tú y quienes
  sigues, en los días publicados.», fr «Toi et les personnes que tu suis,
  sur les journées publiées.»). F3 in #1940.
- 2026-12-04, domanda di prodotto della G (dopo le bevande tolte): «Sì,
  così». Si condividono solo il voto e l'après-ski sì/no, con un
  interruttore per giornata spento di default; la classifica delle serate
  è fra te e chi segui, sulle giornate pubblicate. Lista della G col via
  del Coordinatore (fork 4): migrazione 0103_ski_day_notes; G1 server →
  passo sul server (sì dell'utente) → G-privacy (sì dell'utente sui
  testi) → G2 app, che non va in un OTA prima che G1 sia sul server.
- 2026-12-05: G1 = #1955 unita (`3ed2d804`): `PUT`/`DELETE
  /me/activities/{key}/ski-notes`, `GET /me/ski-evenings-board`,
  migrazione `0103_ski_day_notes` (due colonne senza default e un CHECK
  `NOT VALID`: misurata su 200.000 giornate, 0,33 s, tabella non
  riscritta). Passo 40 sul server fatto dal Coordinatore col sì
  dell'utente (`32e44779`, la `0103` applicata).
- 2026-12-05: testi della privacy della G: «Sì, così». Un paragrafo dopo
  quello del meteo dello sci, in cinque lingue, e la data della privacy al
  5 dicembre 2026: #1960 unita (`39d04201`). La copia sul sito è del
  Coordinatore, col sì dell'utente.
- 2026-12-05: testi della parte G2: «Sì, così». In cinque lingue: «Share
  rating and après-ski» → «Condividi voto e après-ski»; «Shared: it counts
  on the evenings leaderboard once the day is published.» → «Condiviso:
  conta nella classifica delle serate quando la giornata è pubblicata.»;
  «Could not share. Try again.» → «Condivisione non riuscita. Riprova.»;
  «Evenings leaderboard» → «Classifica delle serate»; «{count} evening /
  {count} evenings» → «{count} serata / {count} serate»; «No shared
  evenings yet.» → «Ancora nessuna serata condivisa.»; «The leaderboard
  could not load.» → «La classifica non si è caricata.» (de, fr, es in
  `out/TASK-549/G2-testi.md`). La media si scrive «4.5» come nella
  tessera della stagione.
- 2026-12-05: G2 = #1995 unita (`abf5b5ee`): l'interruttore per giornata
  in `SkiDayNotes`, lo stato della condivisione in `ski-notes.json`
  (`sharing`: put, sent, delete), gli invii in attesa che ripartono
  all'apertura di «Giornate», la classifica delle serate in fondo a
  «Giornate». Prova nel simulatore contro un'API locale: tutto giusto,
  tranne che la classifica non si richiedeva dopo una condivisione fatta
  dalla pagina della giornata. Correzione #1998 (solo `SkiDaysPage.tsx` e
  il suo test, lista dal Coordinatore): la classifica si richiede quando
  una condivisione arriva al server. Task chiuso: restano l'OTA 35 e la
  prova sul telefono.
