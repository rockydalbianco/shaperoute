# TASK-583 — Tennis e padel: i circoli, le squadre e i dati di tutta la partita

**Stato**: In corso · parte 0 (solo docs) scritta il 2026-12-08. Le
scelte hanno una **previsione dell'agente, da confermare dall'utente**: è
la risposta che l'utente ha dato alla stessa domanda in TASK-579, adattata
a tennis e padel. Nessuna scelta è ancora dell'utente; il codice non è
partito
**Fase**: 5 · **Filone**: «Campo» (TASK-552), richiesta diretta
dell'utente fuori dalla regola dei tre filoni del 2026-11-26: le parti 0
sono permesse, il codice di ogni parte aspetta il sì dell'utente e un posto
in coda (Coordinatore)
**Branch**: parte 0 `docs/TASK-583-part-0` (senza PR, la raccoglie il
Coordinatore); poi una PR per parte
**ADR**: nessuno finché l'utente non conferma; numero dal Coordinatore a
scelte confermate · numero del task dal Coordinatore (fork 4) il
2026-12-05; via alla parte 0 dal Coordinatore (fork 6) il 2026-12-08
**Stampo**: `tasks/TASK-579.md` (branch `docs/TASK-579-part-0`, dd140f37),
sezione «Lo stampo per i task gemelli», e ADR-0459; gemelli già scritti:
`tasks/TASK-580.md` (pallavolo), `tasks/TASK-581.md` (basket),
`tasks/TASK-582.md` (golf, per il circolo)
**Dipende da**: TASK-552 (ADR-0436), in particolare la sua **parte H**
(la partita di tennis e padel, non ancora fatta); TASK-579 (ADR-0459);
TASK-495 (i Gruppi, ADR-0402)

## Chi possiede la partita

La partita di tennis e di padel (set e game, i tocchi, singolo o doppio,
il lato nel padel) **non è di questo task**: è la parte H di TASK-552, e
la sessione «Sport tennis e paddle» (`local_b27d0d09`) è quella che ha
portato le scelte di tennis e padel in 552. La 583 aggiunge **solo quello
che la 579 aggiunge al calcio**: tutta la partita, il circolo e le
squadre, tornei e campionati, la pagina del club, la diretta. Ogni pezzo
della partita in sé si chiede a quella sessione e a 552, non qui.

## Previsione (regola del 2026-12-08)

L'utente, il 2026-12-08: «vai avanti tutta la notte … domani li vedo io …
di solito io accetto, vai avanti con una previsione». Il Coordinatore ha
dato la regola: ognuno avanza con la propria proposta, marcata
«previsione dell'agente, da confermare dall'utente»; per questo task soli
documenti.

Ogni **Previsione** qui sotto è quindi una risposta **non data**
dall'utente: diventa «Risposta», con le sue parole e la data, solo quando
l'utente conferma o cambia. Nessun codice, e in particolare nulla sui
minori o sui dati di altre persone, nasce da una previsione.

## Obiettivo

Le richieste dell'utente, il 2026-12-05 nella sessione di TASK-552: i dati
di tutta la partita, le squadre che si registrano e caricano le rose,
«tutte le categorie del mondo», più avanti le partite trasmesse (testo
completo in `tasks/TASK-579.md`, «Obiettivo»); 15:53Z «stessa cosa per la
pallavolo basket golf tennis apri varie task» (da qui questo task); 16:01Z
la pagina della squadra con «storia bilanci...», «presidente dove si
trovano».

Lo stampo dice di leggere **il circolo e il doppio** al posto della
squadra, **i tornei** al posto dei campionati, e di mettere il padel
dentro solo se l'utente lo vuole (scelta 0).

Alla fine della parte 0 ogni richiesta ha una scelta dell'utente scritta
qui, con le sue parole e la data, e le parti del codice sono elencate in
ordine. Nessun codice in questa parte.

## Cosa c'è già in `main` (letto il 2026-12-08, b5b1d59f)

**Gli sport ci sono, la partita no.**

- `tennis` e `padel` sono nel registro: i profili dell'app
  (`apps/mobile/src/sports/tennis.ts`, 🎾, Apple `.tennis`, Health Connect
  76; `padel.ts`), il server (`services/api/shaperoute_api/sports/tennis.py`,
  `padel.py`: «la partita in sé arriva con la parte H; fino ad allora si
  salva con la traccia»), le attività ammesse dalla migrazione 0101 e la
  tabella delle partite al chiuso, che li ammette dalla 0110.
- Nel pannello degli sport sono **«Soon»** (`settings/sport.ts`,
  `fromProfile("tennis", false)`, `fromProfile("padel", false)`).
- **Non** sono in `MATCH_SPORTS` né in `INDOOR_MATCH_SPORTS`
  (`packages/shared-types`): oggi ci sono solo `football` e `futsal`. La
  partita è la **parte H di TASK-552**, non ancora partita.

Le scelte di 552 che valgono già (dell'utente, 2026-12-04, scelta 1 bis):
tennis singolo o doppio, scelto all'avvio; padel sempre doppio; risultato
a set e game, scritto a fine partita o game per game; a un tocco ace,
doppio fallo, vincente, errore; km e mappa del campo all'aperto, km
«(stima)» al coperto; nel padel il lato («destra» o «sinistra») scelto e
ricordato, nel tennis nessun ruolo. Badge (scelta 11): primo set vinto,
10 ace. Questo task **non le rifà**.

Da TASK-579 (ADR-0459), solo documenti: tabellino (A), squadra Gruppo
«Team» (B), campionati e club da Wikidata (C), bilanci e pagina del club
(D0, D), diretta testuale (E); il video in TASK-593.

## Contesto da leggere

- `tasks/TASK-579.md` (lo stampo) e ADR-0459, per grep in `DECISIONS.md`.
- `tasks/TASK-552.md`, scelta 1 bis, scelta 11 e la parte H; ADR-0436.
- `tasks/TASK-582.md` per il circolo (lo stesso tipo di Gruppo).
- `GRUPPI.md` §4 (ruoli), §11 (privacy).

## I fatti che pesano (prima delle domande)

Valgono quelli di TASK-579 («Persone private», «Minori», «Trasmettere le
partite»), non ripetuti qui. Per tennis e padel in più:

**Le classifiche federali sono dati personali.** In Italia la FITP (che
governa anche il padel) dà a ogni tesserato una classifica (4.NC … 1ª
categoria) e la pubblica; resta un dato personale di persone private,
legato al nome: MuW non lo carica e non lo copia. La propria classifica la
può scrivere chi gioca, come l'handicap del golf (TASK-582).

**Il gioco.** Si gioca uno contro uno o due contro due: la «squadra» di
tutti i giorni è il compagno di doppio. Esistono anche i campionati a
squadre dei circoli (in Italia Serie A1, A2, B, C e D, maschili e
femminili, e quelli del padel), con incontri fatti di più singolari e
doppi. Il punteggio è a punti (15, 30, 40), game, set e tie-break; il
padel aggiunge il «punto d'oro» in molti tornei.

**Minori.** Le scuole tennis dei circoli e i tornei giovanili (Under 10 …
Under 18) sono una parte grande dei tesserati; vale la regola della 579
senza cambi.

**Le fonti dei dati, le licenze, il costo** (indicativo, da ricontrollare
prima di spendere):

| Cosa | Fonte | Licenza / costo | Copertura |
| --- | --- | --- | --- |
| Campi da tennis e padel | OpenStreetMap (`sport=tennis`, `sport=padel`) | ODbL, gratis, con attribuzione | buona per il tennis, a buchi per il padel (molti campi nuovi) |
| Circoli noti, tornei professionistici (Slam, ATP, WTA, Premier Padel), giocatori professionisti | Wikidata | CC0, gratis | buona per i professionisti; i giocatori professionisti sono persone pubbliche |
| Storia del circolo | Wikipedia | CC BY-SA: fonte e link | i circoli noti |
| Tabelloni, risultati e classifiche ATP/WTA dal vivo | fornitori a pagamento (Sportradar e simili, i dati ufficiali dei circuiti) | da decine di euro al mese a contratti | professionisti |
| Classifiche e tornei dei tesserati | federazioni (FITP in Italia) | dati personali, pubblicati ma non riutilizzabili | — |
| Stemmi, loghi, foto | circoli, agenzie | marchi e diritti d'autore: licenze | — |
| Bilanci | i circoli sono quasi tutti ASD o SSD che non pubblicano; poche società | come in 579 D0 | pochissimi |

In breve: i campi ci sono gratis da OpenStreetMap; dei giocatori solo i
professionisti sono pubblici, e i loro dati dal vivo si comprano; i
tornei di circolo li crea il circolo.

## Parte 0 — le scelte

Una domanda in più dello stampo (la 0, il padel), poi le otto di TASK-579
adattate. La partita in sé non si chiede qui (vedi «Chi possiede la
partita»).

0. **Il padel dentro questo task.** Proposta: sì, tennis e padel insieme,
   come in 552: stessi circoli (spesso hanno tutti e due), stessa
   federazione in Italia, stessa forma di partita. Dove differiscono (il
   padel sempre in doppio, il lato, i campionati suoi) lo dice ogni
   scelta.
   **Previsione dell'agente, da confermare dall'utente**: «Sì, insieme»
   (l'utente aveva chiesto «tennis e paddle» insieme in 552, scelta 1 bis).
   Alternativa: solo il tennis, il padel in un task suo più avanti.
1. **Il tabellino della partita: quali dati e chi li segna.** Proposta:
   oltre ai propri tocchi (552 H), i numeri di tutta la partita per tutti
   i giocatori in campo: ace, doppi falli, vincenti ed errori di ognuno,
   game per game, chi ha servito ogni game, i tie-break. Lo segna chi
   registra; gli altri giocatori con l'account compaiono col nome e
   ricevono la partita da accettare (così entra nelle loro partite);
   chi non ha l'account compare come «Avversario», «Compagno», senza nome.
   Lo vede chi vede la partita.
   **Previsione** (risposta dell'utente alla scelta 1 della 579, «Sì,
   così»): «Sì, così». Alternative: solo il risultato a set e game per
   tutti; anche le statistiche fini (prima di servizio, punti vinti al
   servizio e in risposta, palle break).
2. **La posizione dei giocatori.** Proposta: all'aperto, la mappa di
   calore di chi registra sul campo disegnato (è già della 552 H); in più,
   come nella 579, quella del compagno di doppio se registra la stessa
   partita con MuW e sceglie di condividerla. Al coperto niente. Non si
   traccia nessuno.
   **Previsione** (scelta 2 della 579, «Sì, così»): «Sì, così».
   Alternative: solo la propria mappa (nessuna condivisa); niente mappe.
3. **La squadra → il circolo, il doppio e la squadra del campionato.**
   Proposta: il circolo è un Gruppo come la squadra della 579 B e il
   circolo del golf (TASK-582), con sport `tennis` e/o `padel`: soci con
   l'account che accettano l'invito; ruoli maestro, direttore sportivo,
   capitano. Il compagno di doppio fisso è una coppia salvata, non un
   Gruppo. La squadra di un campionato a squadre è un sottoinsieme dei
   soci, scelto per l'incontro. Niente schede di persone senza account.
   **Previsione** (scelta 3 della 579): «Sì, così». Alternativa scartata
   nella 579: soci caricati anche senza account.
4. **Minori, classifica federale e chi vede cosa.** Proposta: la regola
   dei minori della 579 senza cambi (anno di nascita, sotto i 14 anni
   fuori, 14–17 mai visibili fuori dal circolo). In più la classifica
   federale: la scrive chi gioca, si mostra come «dichiarata», la vedono
   solo i soci del circolo e gli avversari di una partita accettata;
   nessuna classifica importata dalla federazione.
   **Previsione** (scelta 4 della 579): «Sì, così», con la riga della
   classifica che la 579 non aveva. Su questa scelta **nessun codice parte
   da una previsione** (regola del Coordinatore).
5. **Campionati e giocatori già caricati → campi, circoli e tornei.**
   Proposta: nessun giocatore dilettante caricato da noi. Da
   OpenStreetMap i campi; da Wikidata i circoli noti e i tornei
   professionistici (con i giocatori professionisti solo come nomi
   pubblici dei tornei, niente statistiche); per i campionati a squadre
   la lista delle serie di ogni paese, e il circolo sceglie la sua. I
   tornei di circolo li crea il circolo. Niente dati a pagamento (niente
   tabelloni ATP/WTA dal vivo).
   **Previsione** (scelta 5 della 579): «Sì, così».
6. **La pagina del circolo: storia, bilanci, presidente, dove si trova.**
   Proposta: la pagina del club della 579 D: i campi sulla mappa (quanti,
   tennis o padel, coperti o no, la superficie), storia propria o da
   Wikipedia con la fonte, presidente e consiglio col loro consenso,
   circolo «verificato».
   **Previsione** (scelta 6 della 579, «Bilanci coi numeri»): anche i
   numeri principali del bilancio dei circoli che lo depositano, dopo la
   verifica D0 della 579 allargata; saranno pochissimi.
7. **Trasmettere le partite.** Proposta: la diretta testuale della 579 E
   (punto per punto o game per game, con la push a chi segue il circolo o
   il giocatore) e, per i tornei di circolo, il tabellone che si aggiorna;
   il video studiato in TASK-593.
   **Previsione** (scelta 7 della 579, «Studiare subito il video»): la
   diretta testuale e il tabellone qui; il video in TASK-593. Se 593 si
   allarga a tennis e padel lo chiede il Coordinatore all'utente, come per
   580, 581 e 582.
8. **Le parti e l'ordine.** Proposta: prima la partita di 552 (parte H),
   poi le parti qui sotto, ognuna dopo la sua gemella della 579. Il codice
   parte solo col sì dell'utente e un posto in coda, dopo i tre filoni.
   **Previsione** (scelta 8 della 579): «Sì, così».

## Le parti (proposta, se le previsioni sono confermate)

Nessuna è partita. Ognuna aspetta il sì dell'utente e un posto in coda;
prima del codice la lista dei file al Coordinatore.

- **Prima, fuori da questo task: TASK-552 H** — la partita di tennis e
  padel coi propri tocchi, `tennis` e `padel` in `MATCH_SPORTS` e
  `INDOOR_MATCH_SPORTS`, set e game, il lato del padel. È di 552 e della
  sessione «Sport tennis e paddle».
- **A — Tutta la partita** (scelte 1–2): i numeri di tutti i giocatori, la
  partita da accettare per chi ha l'account, la mappa condivisa del
  compagno. Dopo la 552 H e la 579 A.
- **B — Il circolo** (scelte 3–4): lo stesso Gruppo del circolo di golf
  (TASK-582 B), la coppia di doppio, la squadra del campionato, la
  classifica dichiarata. Aspetta la 579 B, la rilettura legale sui minori
  e la privacy (la classifica è un dato nuovo).
- **C — Campi, circoli, tornei e campionati** (scelta 5): l'importazione
  della 579 C con le query del tennis e del padel e le serie dei
  campionati a squadre.
- **D — La pagina del circolo** (scelta 6): sopra la 579 D.
- **E — Diretta e tabellone** (scelta 7): sopra la 579 E; il tabellone
  dei tornei di circolo è nuovo.
- **F — L'orologio**: i tocchi dal polso sono già la parte F di 552.

### Cosa si riusa, senza duplicarlo

Della 579: il Gruppo, la regola dei minori, l'importazione da Wikidata, la
rivendicazione e la verifica, la pagina del club, la diretta e le sue
push. Della 582: il circolo e il dato «dichiarato» (lì l'handicap, qui la
classifica), da fare una volta sola. Della 552: la partita, il punteggio a
set e game, la mappa del campo. La 583 aggiunge solo quello che è di
tennis e padel: i numeri di tutti i giocatori, la coppia, la squadra del
campionato, il tabellone.

## Incroci

- **TASK-552 H** e la sessione «Sport tennis e paddle» (`local_b27d0d09`):
  la partita viene prima ed è loro. Il punteggio a set della pallavolo
  (TASK-580) e quello del tennis vanno disegnati insieme nella 552 H.
- **TASK-579 e i gemelli 580, 581, 582**: ogni parte comune nasce una
  volta, nella 579; il circolo una volta sola con la 582.
- **TASK-495 (Gruppi)**: il circolo, i tornei di circolo.
- **TASK-593**: il video, se il Coordinatore lo allarga.
- **i18n** e **privacy** (app e sito): file condivisi, turni dal
  Coordinatore; la classifica dichiarata è una riga nuova della privacy.

## Criteri di accettazione

- [x] Parte 0 scritta: chi possiede la partita, richieste, cosa c'è in
      `main`, fatti che pesano, scelte 0–8 con la loro previsione, parti,
      riuso, incroci.
- [ ] L'utente conferma o cambia ogni previsione; la riga diventa
      «Risposta» con le sue parole e la data.
- [ ] ADR (numero dal Coordinatore) scritto a scelte confermate, con la
      riga d'indice.
- [ ] Branch spinto e Coordinatore avvisato.

## File toccati

Parte 0:

```
docs/tasks/TASK-583.md   (nuovo)
```

Dopo la conferma, nello stesso branch: l'ADR in `docs/DECISIONS.md`. Le
parti A–F: la lista si manda al Coordinatore prima del codice.

## Fuori scope

- Qualsiasi codice, in questa parte.
- La partita di tennis e padel coi propri tocchi (TASK-552 H).
- Le classifiche federali e ogni dato della federazione.
- Comprare dati da un fornitore o firmare licenze.
- Il video in diretta (TASK-593).
- Dati di persone che non hanno l'account.

## Avanzamento

- 2026-12-08: parte 0 scritta con le previsioni, su `docs/TASK-583-part-0`
  da `main` b5b1d59f. Aspetta le conferme dell'utente.

## Esito

*(a fine task)*
