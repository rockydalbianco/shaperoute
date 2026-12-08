# TASK-580 — Pallavolo e beach volley: lo sport, le squadre e i dati di tutta la partita

**Stato**: In corso · parte 0 (solo docs) scritta il 2026-12-08 di notte.
Le scelte hanno una **previsione dell'agente, da confermare
dall'utente**: è la risposta che l'utente ha dato alla stessa domanda in
TASK-579, o la proposta dell'agente dove la 579 non aveva la domanda.
Nessuna scelta è ancora dell'utente; il codice non è partito
**Fase**: 5 · **Filone**: «Campo» (TASK-552), richiesta diretta
dell'utente fuori dalla regola dei tre filoni del 2026-11-26: le parti 0
sono permesse, il codice di ogni parte aspetta il sì dell'utente e un posto
in coda (Coordinatore)
**Branch**: parte 0 `docs/TASK-580-part-0` (senza PR, la raccoglie il
Coordinatore); poi una PR per parte
**ADR**: nessuno finché l'utente non conferma; numero dal Coordinatore
(fork 5) a scelte confermate · numero del task dal Coordinatore (fork 4)
il 2026-12-05
**Stampo**: `tasks/TASK-579.md` (branch `docs/TASK-579-part-0`, dd140f37),
sezione «Lo stampo per i task gemelli», e ADR-0459
**Dipende da**: TASK-552 (gli sport di campo, ADR-0436: la partita e la
partita al chiuso che ci sono già), TASK-579 (ADR-0459: tabellino,
squadre, campionati, pagina del club, diretta testuale), TASK-495 (i
Gruppi, ADR-0402)

## Previsione notturna (2026-12-08)

L'utente, la sera del 2026-12-08: «vai avanti tutta la notte … domani li
vedo io … di solito io accetto, vai avanti con una previsione». Il
Coordinatore (fork 5) ha dato la regola per la notte: ognuno avanza con la
propria proposta, marcata «previsione dell'agente, da confermare
dall'utente»; per questo task soli documenti.

Quindi in questo file ogni **Previsione** è una risposta **non data**
dall'utente. Domattina l'utente conferma o cambia; solo allora la riga
diventa «Risposta», con le sue parole e la data. Nessun codice, e in
particolare nulla sui minori o sui dati di altre persone, nasce da una
previsione.

## Obiettivo

Le richieste dell'utente, il 2026-12-05 nella sessione di TASK-552:

- 15:51Z, sul calcio: «aggiungi anche i dati partita amarcatori angoli
  posizione dei giocatori le squadre si possono registarre all app e
  caricare le loro rose e poi piu avanti trasmettiamo le partite magari»;
- poco dopo: «poi metti tutte le categorie del mondo con tutte le squadre
  tutti i giocatori della serie a serie b di tutto il mondo fio alla
  seconda categoria»;
- 15:53Z: «stessa cosa per la pallavolo basket golf tennis apri varie
  task» (da qui questo task);
- 16:01Z: «metti anche il nome scquadre con storia bilanci...» e
  «presidente dove si trovano».

Alla fine della parte 0 ogni richiesta ha una scelta dell'utente scritta
qui, con le sue parole e la data, e le parti del codice sono elencate in
ordine. Nessun codice in questa parte.

## Cosa c'è già e cosa manca

**La pallavolo non è uno sport dell'app.** Nel registro (`apps/mobile/src/sports/`,
`packages/shared-types`) non c'è né `volleyball` né `beach_volleyball`;
TASK-552 l'aveva messa fuori scope («Pallavolo e beach volley: con lo
stesso stampo, in un task loro»). La sola traccia nel codice è un'icona
del gruppo degli esercizi di stretching (`stretch/categoryIcons.ts`), che
non c'entra.

Da TASK-552 (ADR-0436), in `main`:

- la partita di calcio e calcetto (`apps/mobile/src/match/`): tempi,
  punteggio noi–loro, i propri numeri a un tocco col minuto o a fine
  partita coi contatori, ruolo da una lista, squadra e avversario come
  testo che l'app ricorda, mappa di calore sul campo da OpenStreetMap;
- la **partita al chiuso** (parte B6, OTA 39, provata dall'utente il
  2026-12-08): senza GPS, la distanza letta da Salute / Health Connect per
  la finestra della partita, «(stima)»; la lista degli sport al chiuso è
  `INDOOR_MATCH_SPORTS` in `packages/shared-types/src/indoorMatch.ts`
  (oggi `football`, `futsal`), quella delle partite `MATCH_SPORTS` in
  `match.ts`;
- la barra «Matches» della modalità (ADR-0421) e `matchesOn`.

Da TASK-579 (ADR-0459), **solo documenti**, nessuna parte partita: il
tabellino di tutta la partita (A), la squadra come Gruppo «Team» (B),
campionati e club da Wikidata (C), D0 sui bilanci e la pagina del club
(D), la diretta testuale (E); il video in TASK-593.

## Contesto da leggere

- `tasks/TASK-579.md` (lo stampo) e ADR-0459, per grep in `DECISIONS.md`.
- `tasks/TASK-552.md`, scelte 2–7 e le parti; ADR-0436.
- `docs/sports/COME-AGGIUNGERE.md`, sezioni 0–5 (la ricetta per uno sport
  nuovo); `docs/sports/CONDIVISO.md`.
- `GRUPPI.md` §4 (ruoli), §11 (privacy) per la squadra.

## I fatti che pesano (prima delle domande)

Valgono quelli di TASK-579 («Persone private», «Minori», «Trasmettere le
partite»), non ripetuti qui. Per la pallavolo in più:

**Minori e squadre femminili.** Nella pallavolo dilettantistica italiana
gran parte dei tesserati sono ragazze e ragazzi dei campionati giovanili
(Under 12 … Under 18) e i campionati di Divisione sono pieni di
minorenni. La scelta 4 pesa più che nel calcio: la rosa di una squadra
giovanile è quasi tutta di minori. Lo stampo lo diceva già.

**Il gioco.** Niente tempo: set a 25 punti (il quinto a 15), con due punti
di scarto; sei in campo che ruotano, il libero che entra e esce senza
contare come cambio. Il beach volley è due contro due, all'aperto sulla
sabbia, set a 21 (il terzo a 15). Al chiuso niente GPS e niente mappa; al
beach il campo è piccolo (16 × 8 m) e la mappa di calore dice poco.

**Le fonti dei dati, le licenze, il costo** (indicativo, da ricontrollare
prima di spendere):

| Cosa | Fonte | Licenza / costo | Copertura |
| --- | --- | --- | --- |
| Campionati e club di vertice (SuperLega, Serie A1 e A2 femminile, A2 e A3 maschile, i campionati esteri), palazzetti | Wikidata | CC0, gratis | buona per la serie maggiore di ogni paese, a buchi sotto |
| Storia del club | Wikipedia | CC BY-SA: fonte e link | i club noti |
| Rose, calendari, risultati e statistiche dei professionisti | fornitori a pagamento (per esempio API-Volleyball, Sportradar; le statistiche ufficiali delle leghe nascono dai software di scout dei club) | da pochi euro al mese con pochi campionati a contratti con la lega | professionisti; nulla sotto la Serie B |
| Stemmi, loghi, foto | club, agenzie | marchi e diritti d'autore: licenze | — |
| Campionati FIPAV dalla Serie B alla Terza Divisione e i giovanili | comitati regionali e territoriali FIPAV | risultati pubblicati, ma nessun archivio aperto e riutilizzabile; i portali non si copiano | Italia a pezzi, mondo quasi nulla |
| Palazzetti e campi da beach | OpenStreetMap (`sport=volleyball`, `sport=beachvolleyball`) | ODbL, gratis, con attribuzione | buona per i campi da beach, media per le palestre |
| Bilanci | i pochi club che sono società di capitali depositano il bilancio; quasi tutti sono ASD/SSD che non pubblicano | come in 579 D0 | poche decine di club |

In breve, come per il calcio: per le dilettanti l'unica fonte vera sono le
squadre che si iscrivono; i dati dei professionisti si comprano.

## Parte 0 — le scelte

Le domande 1–8 sono quelle di TASK-579, adattate. Prima ci sono le
domande per **aggiungere lo sport** (0a–0d), che la 579 non aveva: lo
stampo dice «prima la parte che lo aggiunge come in TASK-552».

### Lo sport

0a. **Quali sport, nomi, emoji, famiglia.** Proposta: due sport,
   `volleyball` «Volleyball» / «Pallavolo» 🏐 e `beach_volleyball` «Beach
   volleyball» / «Beach volley» 🏐, nella famiglia «On the field» / «In
   campo» dopo il padel. Il sitting volley e il «green volley» (sull'erba)
   come formato dentro «Pallavolo», non sport a sé.
   **Previsione dell'agente, da confermare dall'utente**: «Sì, così» (la
   proposta; la 579 non aveva questa domanda). Alternative: solo la
   pallavolo (il beach più avanti); tre sport col sitting volley a parte.
0b. **I numeri di una partita.** Proposta: il risultato **set per set**
   (25-21, 22-25, …), scritto punto per punto con due tasti grandi «noi» e
   «loro» o, a fine partita, set per set; durata, battito e calorie
   dall'orologio; la distanza al chiuso come la partita al chiuso di 552
   (da Salute, «(stima)»), e al beach il GPS senza mappa di calore. A un
   tocco i propri punti: attacco, muro, ace, e l'errore al servizio.
   **Previsione**: «Sì, così» (come la scelta 4 di 552, che l'utente
   aveva preso com'era). Alternative: solo il risultato dei set; anche
   ricezione e difesa (bagher, ricezioni positive).
0c. **Ruolo e squadra.** Proposta: il ruolo da una lista prima del primo
   set e ricordato: palleggiatore, opposto, schiacciatore (banda), centrale,
   libero; al beach nessun ruolo (o lato destro / sinistro, se l'utente lo
   vuole come per il padel). Squadra e avversario come testo, come in 552
   prima della squadra-Gruppo.
   **Previsione**: «Sì, così» (scelta 6 di 552). Alternativa: senza ruolo.
0d. **Al chiuso o all'aperto.** Proposta: la pallavolo parte «al chiuso»
   (la scelta si ricorda, come `indoorChoice` di 552), il beach sempre
   all'aperto col GPS.
   **Previsione**: «Sì, così». Alternativa: si chiede ogni volta.

### Le otto scelte dello stampo

1. **Il tabellino della partita: quali dati e chi li segna.** Proposta:
   oltre ai propri numeri, il tabellino di tutta la partita: il punteggio
   di ogni set, i punti di ciascun giocatore delle due squadre divisi in
   attacco, muro e ace, gli errori, i cambi e i time-out. Lo compila chi
   registra o il segnapunti della squadra. I giocatori sono quelli della
   rosa quando la squadra è su MuW; altrimenti, e per l'avversario, solo il
   numero di maglia. Lo vede chi vede la partita.
   **Previsione** (risposta dell'utente alla scelta 1 della 579): «Sì,
   così». Alternative: meno dati (solo i set e i punti a giocatore); più
   dati (ricezione, difesa, percentuali in attacco, come uno scout).
2. **La posizione dei giocatori.** Proposta: la **rotazione** al posto
   della formazione: a ogni set chi parte in quale zona (da 1 a 6) e chi è
   il libero, con la rotazione che avanza da sola a ogni cambio palla
   segnato nel tabellino. **Niente mappe di calore**: al chiuso non c'è il
   GPS e al beach il campo è troppo piccolo perché dicano qualcosa. Non si
   traccia nessuno.
   **Previsione**: «Sì, così» (alla scelta 2 della 579 l'utente aveva
   preso formazione + mappe di calore; qui le mappe non ci sono per una
   ragione tecnica, non per una scelta). Alternative: solo la rotazione
   iniziale, senza farla avanzare; niente rotazione.
3. **Le squadre su MuW e le rose.** Proposta: la stessa squadra della 579
   B, un Gruppo di tipo «Team» con sport `volleyball` o `beach_volleyball`:
   rosa di chi ha l'account e accetta l'invito, con ruolo e numero di
   maglia; staff (allenatore, dirigente, segnapunti, scoutman). Al beach la
   «squadra» è la coppia. Niente schede di persone senza account.
   **Previsione** (scelta 3 della 579): «Sì, così». Alternativa scartata
   nella 579: rosa anche senza account.
4. **Minori e chi vede cosa.** Proposta: la regola della 579, senza
   cambiarla: anno di nascita per entrare in rosa; sotto i 14 anni non si
   entra finché non c'è il consenso dei genitori (parte sua, comune ai
   gemelli); 14–17 solo col proprio account e mai visibili fuori dalla
   squadra; rosa e dati solo ai membri; fuori nome, sport, categoria,
   palestra e risultati. Rilettura di un legale prima di accendere. Una
   squadra giovanile vede le stesse regole: con rose quasi tutte di 14–17
   anni resta in pratica una squadra chiusa.
   **Previsione** (scelta 4 della 579): «Sì, così». Su questa scelta
   **nessun codice parte da una previsione** (regola del Coordinatore).
5. **Campionati, squadre e giocatori già caricati.** Proposta: nessun
   giocatore caricato da noi; da Wikidata i campionati e i club di vertice
   del mondo coi palazzetti, come schede che il club può rivendicare; per
   le altre la lista delle categorie di ogni paese (in Italia Serie B,
   C, D, Prima, Seconda e Terza Divisione e i giovanili, da ricontrollare
   coi nomi FIPAV della stagione), e la squadra si crea scegliendo la sua.
   Niente dati a pagamento.
   **Previsione** (scelta 5 della 579): «Sì, così».
6. **La pagina della squadra: storia, bilanci, presidente, dove si
   trova.** Proposta: la pagina del club della 579 D: palestra o campo
   sulla mappa, storia propria o da Wikipedia con la fonte, presidente e
   dirigenti col loro consenso (i club di vertice col nome pubblico),
   squadra «verificata».
   **Previsione** (scelta 6 della 579, «Bilanci coi numeri»): anche i
   numeri principali del bilancio per i club che lo depositano, dopo la
   verifica D0 della 579 allargata alla pallavolo. Da dire all'utente: i
   club di pallavolo con un bilancio pubblico sono pochi, quindi la riga
   comparirà su poche pagine.
7. **Trasmettere le partite.** Proposta: la diretta testuale della 579 E
   (punto per punto, set per set, con la push a chi segue la squadra); il
   video studiato in **TASK-593**, che si allarga alla pallavolo invece di
   aprire un task nuovo.
   **Previsione** (scelta 7 della 579, «Studiare subito il video»): la
   diretta testuale qui; il video in TASK-593 per tutti gli sport. Il
   perimetro di 593 lo decide il Coordinatore con l'utente.
8. **Le parti e l'ordine.** Proposta: prima lo sport (A, B), poi le parti
   della 579 riprese per la pallavolo nello stesso ordine (C → G); ogni
   parte dopo la sua gemella della 579, che porta il codice comune. Il
   codice parte solo col sì dell'utente e un posto in coda, dopo i tre
   filoni.
   **Previsione** (scelta 8 della 579): «Sì, così».

## Le parti (proposta, se le previsioni sono confermate)

Nessuna è partita. Ognuna aspetta il sì dell'utente e un posto in coda;
prima del codice la lista dei file al Coordinatore.

- **A — Lo sport nel registro** (server prima, come TASK-552 A e 533 A):
  `volleyball` e `beach_volleyball` nel contratto
  (`packages/shared-types`), la migrazione che allarga
  `runs_activity_check` (numero dal Coordinatore con la lista dei file),
  i profili dell'app (`apps/mobile/src/sports/volleyball.ts`,
  `beachVolleyball.ts`, nuovi) con il tipo di allenamento di Apple
  (`.volleyball`, 51) e quello di Health Connect (da verificare in A), i
  nomi nelle cinque lingue. Gli sport restano «Soon» fino alla B.
- **B — La partita di pallavolo** (scelte 0b–0d): punteggio a set e
  punti, i propri punti a un tocco, ruolo, squadra come testo, la partita
  al chiuso di 552 (`INDOOR_MATCH_SPORTS` + `volleyball`), il beach col
  GPS. Riusa `match/` senza duplicarlo: il punteggio a set è nuovo (il
  calcio ha tempi e gol), quindi uno stato suo accanto a `matchState.ts`,
  non un ramo dentro. Si accende col sì dell'utente.
- **C — Tabellino e rotazione** (scelte 1–2): dopo la 579 A, che porta il
  tabellino comune; qui solo gli eventi della pallavolo e la rotazione.
- **D — La squadra** (scelte 3–4): niente codice suo se la 579 B fa il
  Gruppo «Team» con lo sport come campo; qui i ruoli della pallavolo, la
  coppia del beach e i testi. Aspetta la 579 B, la rilettura legale sui
  minori e la privacy.
- **E — Campionati e club** (scelta 5): le query Wikidata e la lista delle
  categorie della pallavolo, sopra l'importazione della 579 C.
- **F — La pagina del club** (scelta 6): sopra la 579 D; la verifica D0
  dei bilanci allargata alla pallavolo.
- **G — La diretta testuale** (scelta 7): sopra la 579 E, gli eventi della
  pallavolo.
- **H — L'orologio** (punti dal polso): dopo il taglio nativo, come la
  parte F di 552.

### Cosa si riusa della 579, senza duplicarlo

Il Gruppo «Team», la regola dei minori, l'importazione da Wikidata, la
rivendicazione e la verifica del club, la pagina del club, la diretta
testuale e le sue push: tutto codice comune che nasce nella 579 con lo
sport come campo. La 580 aggiunge solo quello che è della pallavolo
(eventi, rotazione, ruoli, categorie, query). Se una parte della 579
nasce legata al calcio, va detto alla sessione della 579 prima, non
copiato qui.

## Incroci

- **TASK-552**: la partita e la partita al chiuso (`match/`,
  `INDOOR_MATCH_SPORTS`, `MATCH_SPORTS`, `matchesOn`); B9 (#2188, armata
  il 2026-12-08) tocca `match/useMatches.ts`. Le parti D (basket) e H
  (tennis, padel) di 552 portano già un punteggio diverso dal calcio:
  il punteggio a set del tennis e quello della pallavolo vanno visti
  insieme, per non farne due.
- **TASK-579 e i gemelli 581–583**: ogni parte comune nasce una volta,
  nella 579.
- **TASK-495 (Gruppi)** e la chat di gruppo: la squadra.
- **TASK-593**: il video, se il Coordinatore lo allarga.
- **i18n** e **privacy** (app e sito): file condivisi, turni dal
  Coordinatore.
- **L'orologio** (`watch/watchSports.ts`, target nativo): TASK-585/586/587.

## Criteri di accettazione

- [x] Parte 0 scritta: richieste, cosa c'è, fatti che pesano, scelte 0a–0d
      e 1–8 con la loro previsione, parti, riuso, incroci.
- [ ] L'utente conferma o cambia ogni previsione; la riga diventa
      «Risposta» con le sue parole e la data.
- [ ] ADR (numero dal Coordinatore) scritto a scelte confermate, con la
      riga d'indice.
- [ ] Branch spinto e Coordinatore avvisato.

## File toccati

Parte 0:

```
docs/tasks/TASK-580.md   (nuovo)
```

Dopo la conferma, nello stesso branch: l'ADR in `docs/DECISIONS.md`. Le
parti A–H: la lista si manda al Coordinatore prima del codice.

## Fuori scope

- Qualsiasi codice, in questa parte.
- Comprare dati da un fornitore o firmare licenze.
- Il video in diretta (TASK-593).
- Dati di persone che non hanno l'account.
- Gli altri gemelli (581 basket, 582 golf, 583 tennis).

## Avanzamento

- 2026-12-08 (notte): parte 0 scritta con le previsioni, su
  `docs/TASK-580-part-0` da `main` 05a2ff81. Aspetta le conferme
  dell'utente.

## Esito

*(a fine task)*
