# TASK-581 — Basket: le squadre e i dati di tutta la partita

**Stato**: In corso · parte 0 (solo docs) scritta il 2026-12-08 di notte.
Le scelte hanno una **previsione dell'agente, da confermare
dall'utente**: è la risposta che l'utente ha dato alla stessa domanda in
TASK-579. Nessuna scelta è ancora dell'utente; il codice non è partito
**Fase**: 5 · **Filone**: «Campo» (TASK-552), richiesta diretta
dell'utente fuori dalla regola dei tre filoni del 2026-11-26: le parti 0
sono permesse, il codice di ogni parte aspetta il sì dell'utente e un posto
in coda (Coordinatore)
**Branch**: parte 0 `docs/TASK-581-part-0` (senza PR, la raccoglie il
Coordinatore); poi una PR per parte
**ADR**: nessuno finché l'utente non conferma; numero dal Coordinatore a
scelte confermate · numero del task dal Coordinatore (fork 4) il
2026-12-05
**Stampo**: `tasks/TASK-579.md` (branch `docs/TASK-579-part-0`, dd140f37),
sezione «Lo stampo per i task gemelli», e ADR-0459; gemello già scritto:
`tasks/TASK-580.md` (pallavolo, branch `docs/TASK-580-part-0`)
**Dipende da**: TASK-552 (ADR-0436), in particolare la sua **parte D**
(la partita di basket, non ancora fatta); TASK-579 (ADR-0459); TASK-495
(i Gruppi, ADR-0402)

## Previsione notturna (2026-12-08)

L'utente, la sera del 2026-12-08: «vai avanti tutta la notte … domani li
vedo io … di solito io accetto, vai avanti con una previsione». Il
Coordinatore (fork 5) ha dato la regola per la notte: ognuno avanza con la
propria proposta, marcata «previsione dell'agente, da confermare
dall'utente»; per questo task soli documenti.

Ogni **Previsione** qui sotto è quindi una risposta **non data**
dall'utente. Domattina l'utente conferma o cambia; solo allora diventa
«Risposta», con le sue parole e la data. Nessun codice, e in particolare
nulla sui minori o sui dati di altre persone, nasce da una previsione.

## Obiettivo

Le richieste dell'utente, il 2026-12-05 nella sessione di TASK-552:
«aggiungi anche i dati partita amarcatori angoli posizione dei giocatori
le squadre si possono registarre all app e caricare le loro rose e poi piu
avanti trasmettiamo le partite magari»; «poi metti tutte le categorie del
mondo con tutte le squadre tutti i giocatori … fio alla seconda
categoria»; 15:53Z «stessa cosa per la pallavolo basket golf tennis apri
varie task» (da qui questo task); 16:01Z «metti anche il nome scquadre con
storia bilanci...» e «presidente dove si trovano».

Alla fine della parte 0 ogni richiesta ha una scelta dell'utente scritta
qui, con le sue parole e la data, e le parti del codice sono elencate in
ordine. Nessun codice in questa parte.

## Cosa c'è già in `main` (letto il 2026-12-08)

**Lo sport c'è, la partita no.**

- `basketball` è nel registro: il profilo `apps/mobile/src/sports/basketball.ts`
  (🏀, allenamento Apple `.basketball`, Health Connect 5), l'attività
  ammessa dal server (migrazione `0101_field_sports.sql`) e nella tabella
  delle partite al chiuso (`0110_indoor_matches.sql` ammette già
  `basketball`).
- Nel pannello degli sport è **«Soon»** (`settings/sport.ts`,
  `fromProfile("basketball", false)`), come gli altri cinque di 552.
- **Non** è in `MATCH_SPORTS` (`packages/shared-types/src/match.ts`) né
  in `INDOOR_MATCH_SPORTS` (`indoorMatch.ts`): oggi ci sono solo
  `football` e `futsal`. La partita di basket con i suoi numeri è la
  **parte D di TASK-552**, non ancora partita.

Le scelte di 552 che valgono già per il basket (2026-12-04, dell'utente):
4 quarti, km «(stima)» al chiuso, risultato noi–loro; a un tocco 2 punti,
3 punti, tiro libero, rimbalzo, assist, fallo (scelta 4); i tocchi durante
la partita, a fine partita o dal polso (scelta 5); i ruoli playmaker,
guardia, ala, ala grande, centro (scelta 6). Questo task **non le rifà**:
parte da lì e aggiunge la squadra e tutta la partita.

Da TASK-579 (ADR-0459), solo documenti: tabellino (A), squadra Gruppo
«Team» (B), campionati e club da Wikidata (C), bilanci e pagina del club
(D0, D), diretta testuale (E); il video in TASK-593.

## Contesto da leggere

- `tasks/TASK-579.md` (lo stampo) e ADR-0459, per grep in `DECISIONS.md`.
- `tasks/TASK-552.md`, scelte 3–6 e la parte D; ADR-0436.
- `tasks/TASK-580.md` per le cose comuni ai gemelli (il punteggio che non
  è a tempo, la mappa di calore al chiuso).
- `GRUPPI.md` §4 (ruoli), §11 (privacy).

## I fatti che pesano (prima delle domande)

Valgono quelli di TASK-579 («Persone private», «Minori», «Trasmettere le
partite»), non ripetuti qui. Per il basket in più:

**Minori.** Il minibasket (dai 5 agli 11 anni) e i campionati giovanili
FIP (Under 13 … Under 19) sono una parte grande dei tesserati; nelle
categorie più basse giocano anche i 16–17enni. La scelta 4 pesa come nella
pallavolo.

**Il gioco.** Quattro quarti (10 minuti FIBA, 12 NBA), eventuali
supplementari; cinque in campo, cambi liberi. Il tabellino del basket è il
più ricco dei gemelli e il più standard: punti, tiri da 2 e da 3 segnati e
tentati, tiri liberi, rimbalzi offensivi e difensivi, assist, palle perse
e recuperate, stoppate, falli, minuti giocati, più/meno. Quasi sempre al
chiuso: niente GPS; il 3×3 e il campetto all'aperto hanno il GPS, ma un
campo da 28 × 15 m (3×3: mezzo campo) dà una mappa di calore povera.

**Le fonti dei dati, le licenze, il costo** (indicativo, da ricontrollare
prima di spendere):

| Cosa | Fonte | Licenza / costo | Copertura |
| --- | --- | --- | --- |
| Campionati e club di vertice (Serie A, A2, NBA, EuroLeague, i campionati esteri), palazzetti | Wikidata | CC0, gratis | buona per le prime divisioni, a buchi sotto |
| Storia del club | Wikipedia | CC BY-SA: fonte e link | i club noti |
| Rose, calendari, risultati, tabellini dei professionisti | fornitori a pagamento (per esempio API-Basketball, Sportradar; i dati ufficiali FIBA passano da un partner della federazione) | da pochi euro al mese a contratti con le leghe | professionisti; nulla sotto la Serie B |
| Stemmi, loghi, foto | club, agenzie | marchi e diritti d'autore: licenze | — |
| Campionati FIP dalla Serie B alle Divisioni e i giovanili | comitati regionali FIP | risultati pubblicati, nessun archivio aperto e riutilizzabile; i portali non si copiano | Italia a pezzi, mondo quasi nulla |
| Palazzetti e campetti | OpenStreetMap (`sport=basketball`) | ODbL, gratis, con attribuzione | buona per i campetti all'aperto, media per le palestre |
| Bilanci | in Serie A e A2 i club sono quasi tutti società di capitali che depositano il bilancio; sotto, ASD/SSD che non pubblicano | come in 579 D0 | qualche decina di club in Italia |

In breve: come per calcio e pallavolo, per le dilettanti l'unica fonte vera
sono le squadre che si iscrivono; i dati dei professionisti si comprano.

## Parte 0 — le scelte

Le otto domande di TASK-579, adattate al basket. Lo sport e la sua partita
non si chiedono qui: li hanno già decisi le scelte di 552.

1. **Il tabellino della partita: quali dati e chi li segna.** Proposta:
   oltre ai propri numeri (552 D), il tabellino di tutta la partita: il
   punteggio di ogni quarto e, per ciascun giocatore delle due squadre,
   punti (da 2, da 3, tiri liberi), rimbalzi, assist e falli; i cambi e i
   time-out. Lo compila chi registra o il segnapunti della squadra. I nomi
   vengono dalla rosa; l'avversario e chi non è in rosa col solo numero di
   maglia. Lo vede chi vede la partita.
   **Previsione** (risposta dell'utente alla scelta 1 della 579): «Sì,
   così». Alternative: meno dati (solo punti a giocatore e quarti); più
   dati (tiri tentati e percentuali, palle perse e recuperate, stoppate,
   minuti, più/meno: il tabellino completo FIBA).
2. **La posizione dei giocatori.** Proposta: il **quintetto** al posto
   della formazione: i cinque che partono, e chi è in campo cambio dopo
   cambio, da cui i minuti giocati di ognuno. Le mappe di calore dei
   compagni che scelgono di condividerle **solo all'aperto** (3×3,
   campetto), dove c'è il GPS; al chiuso nessuna. Non si traccia nessuno.
   **Previsione** (scelta 2 della 579, «Sì, così»: formazione + mappe di
   calore condivise): «Sì, così», col quintetto al posto della formazione.
   Alternative: solo il quintetto iniziale, senza minuti; niente mappe.
3. **Le squadre su MuW e le rose.** Proposta: la squadra della 579 B, un
   Gruppo di tipo «Team» con sport `basketball`: rosa di chi ha l'account e
   accetta l'invito, con ruolo (la lista di 552) e numero di maglia; staff
   (allenatore, vice, dirigente, segnapunti). Niente schede di persone
   senza account; l'ospite col soprannome.
   **Previsione** (scelta 3 della 579): «Sì, così». Alternativa scartata
   nella 579: rosa anche senza account.
4. **Minori e chi vede cosa.** Proposta: la regola della 579, senza
   cambiarla: anno di nascita per entrare in rosa; sotto i 14 anni no
   (minibasket e Under 13 aspettano il consenso dei genitori, in una parte
   comune ai gemelli); 14–17 solo col proprio account e mai visibili fuori
   dalla squadra; rosa e dati solo ai membri; da fuori nome, sport,
   categoria, palestra e risultati. Rilettura di un legale prima di
   accendere.
   **Previsione** (scelta 4 della 579): «Sì, così». Su questa scelta
   **nessun codice parte da una previsione** (regola del Coordinatore).
5. **Campionati, squadre e giocatori già caricati.** Proposta: nessun
   giocatore caricato da noi; da Wikidata i campionati e i club di vertice
   del mondo (NBA e EuroLeague comprese) coi palazzetti, come schede che il
   club può rivendicare; per le altre la lista delle categorie di ogni
   paese (in Italia Serie B, C, D, Promozione, Divisioni e giovanili, da
   ricontrollare coi nomi FIP della stagione), e la squadra si crea
   scegliendo la sua. Niente dati a pagamento.
   **Previsione** (scelta 5 della 579): «Sì, così».
6. **La pagina della squadra: storia, bilanci, presidente, dove si
   trova.** Proposta: la pagina del club della 579 D: palazzetto sulla
   mappa, storia propria o da Wikipedia con la fonte, presidente e
   dirigenti col loro consenso (i club di vertice col nome pubblico),
   squadra «verificata».
   **Previsione** (scelta 6 della 579, «Bilanci coi numeri»): anche i
   numeri principali del bilancio dei club che lo depositano (in Italia
   la Serie A e buona parte della A2), dopo la verifica D0 della 579
   allargata al basket.
7. **Trasmettere le partite.** Proposta: la diretta testuale della 579 E
   (canestro per canestro, quarto per quarto, con la push a chi segue la
   squadra); il video studiato in TASK-593, allargato al basket.
   **Previsione** (scelta 7 della 579, «Studiare subito il video»): la
   diretta testuale qui; il video in TASK-593. Come per la 580, se 593 si
   allarga o no lo chiede il Coordinatore all'utente.
8. **Le parti e l'ordine.** Proposta: prima la partita di basket di 552
   (parte D), poi le parti della 579 riprese per il basket nello stesso
   ordine; ogni parte dopo la sua gemella della 579. Il codice parte solo
   col sì dell'utente e un posto in coda, dopo i tre filoni.
   **Previsione** (scelta 8 della 579): «Sì, così».

## Le parti (proposta, se le previsioni sono confermate)

Nessuna è partita. Ognuna aspetta il sì dell'utente e un posto in coda;
prima del codice la lista dei file al Coordinatore.

- **Prima, fuori da questo task: TASK-552 D** — la partita di basket coi
  propri numeri, `basketball` in `MATCH_SPORTS` e `INDOOR_MATCH_SPORTS`,
  i quarti. È della sessione di 552; questo task la aspetta.
- **A — Tabellino e quintetto** (scelte 1–2): dopo la 579 A (il
  tabellino comune) e la 552 D; qui gli eventi del basket, il quintetto,
  i cambi e i minuti.
- **B — La squadra** (scelte 3–4): niente codice suo se la 579 B fa il
  Gruppo «Team» con lo sport come campo; qui i ruoli e i testi. Aspetta la
  579 B, la rilettura legale sui minori e la privacy.
- **C — Campionati e club** (scelta 5): le query Wikidata e la lista delle
  categorie del basket, sopra l'importazione della 579 C.
- **D — La pagina del club** (scelta 6): sopra la 579 D; D0 dei bilanci
  allargata al basket.
- **E — La diretta testuale** (scelta 7): sopra la 579 E.
- **F — L'orologio**: i punti dal polso sono già la parte F di 552; qui
  solo, se serve, il tabellino dal polso, dopo il taglio nativo.

### Cosa si riusa, senza duplicarlo

Della 579: il Gruppo «Team», la regola dei minori, l'importazione da
Wikidata, la rivendicazione e la verifica del club, la pagina del club, la
diretta testuale e le sue push. Della 552: la partita di basket (parte D),
la partita al chiuso con la distanza da Salute, i ruoli. La 581 aggiunge
solo quello che è del basket: gli eventi del tabellino, il quintetto e i
minuti, le categorie, le query. Se una parte della 579 nasce legata al
calcio, va detto alla sessione della 579 prima, non copiato qui.

## Incroci

- **TASK-552 D**: la partita di basket viene prima; il punteggio a quarti
  è suo. B9 (#2188) tocca `match/useMatches.ts`.
- **TASK-579 e i gemelli 580, 582, 583**: ogni parte comune nasce una
  volta, nella 579. Con la 580: il quintetto qui e la rotazione là sono
  due forme di «chi è in campo»; da disegnare insieme nella 579 A.
- **TASK-495 (Gruppi)** e la chat di gruppo: la squadra.
- **TASK-593**: il video, se il Coordinatore lo allarga.
- **i18n** e **privacy** (app e sito): file condivisi, turni dal
  Coordinatore.
- **L'orologio** (`watch/watchSports.ts`, target nativo): TASK-585/586/587
  e la parte F di 552.

## Criteri di accettazione

- [x] Parte 0 scritta: richieste, cosa c'è in `main`, fatti che pesano,
      scelte 1–8 con la loro previsione, parti, riuso, incroci.
- [ ] L'utente conferma o cambia ogni previsione; la riga diventa
      «Risposta» con le sue parole e la data.
- [ ] ADR (numero dal Coordinatore) scritto a scelte confermate, con la
      riga d'indice.
- [ ] Branch spinto e Coordinatore avvisato.

## File toccati

Parte 0:

```
docs/tasks/TASK-581.md   (nuovo)
```

Dopo la conferma, nello stesso branch: l'ADR in `docs/DECISIONS.md`. Le
parti A–F: la lista si manda al Coordinatore prima del codice.

## Fuori scope

- Qualsiasi codice, in questa parte.
- La partita di basket coi propri numeri (TASK-552 D).
- Comprare dati da un fornitore o firmare licenze.
- Il video in diretta (TASK-593).
- Dati di persone che non hanno l'account.
- Gli altri gemelli (580 pallavolo, 582 golf, 583 tennis).

## Avanzamento

- 2026-12-08 (notte): parte 0 scritta con le previsioni, su
  `docs/TASK-581-part-0` da `main` c62facd5. Aspetta le conferme
  dell'utente.

## Esito

*(a fine task)*
