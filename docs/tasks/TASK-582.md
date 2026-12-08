# TASK-582 — Golf: i circoli, le gare e i dati di tutto il giro

**Stato**: In corso · parte 0 (solo docs) scritta il 2026-12-08. Le
scelte hanno una **previsione dell'agente, da confermare dall'utente**: è
la risposta che l'utente ha dato alla stessa domanda in TASK-579, adattata
al golf. Nessuna scelta è ancora dell'utente; il codice non è partito
**Fase**: 5 · **Filone**: «Campo» (TASK-552), richiesta diretta
dell'utente fuori dalla regola dei tre filoni del 2026-11-26: le parti 0
sono permesse, il codice di ogni parte aspetta il sì dell'utente e un posto
in coda (Coordinatore)
**Branch**: parte 0 `docs/TASK-582-part-0` (senza PR, la raccoglie il
Coordinatore); poi una PR per parte
**ADR**: nessuno finché l'utente non conferma; numero dal Coordinatore a
scelte confermate · numero del task dal Coordinatore (fork 4) il
2026-12-05; via alla parte 0 dal Coordinatore (fork 6) il 2026-12-08
**Stampo**: `tasks/TASK-579.md` (branch `docs/TASK-579-part-0`, dd140f37),
sezione «Lo stampo per i task gemelli», e ADR-0459; gemelli già scritti:
`tasks/TASK-580.md` (pallavolo), `tasks/TASK-581.md` (basket)
**Dipende da**: TASK-552 (ADR-0436), in particolare la sua **parte C**
(la scorecard, non ancora fatta); TASK-579 (ADR-0459); TASK-495 (i Gruppi,
ADR-0402)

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
di tutta la partita, le squadre che si registrano e caricano le rose, «tutte
le categorie del mondo», più avanti le partite trasmesse (testo completo in
`tasks/TASK-579.md`, «Obiettivo»); 15:53Z «stessa cosa per la pallavolo
basket golf tennis apri varie task» (da qui questo task); 16:01Z la pagina
della squadra con «storia bilanci...», «presidente dove si trovano».

Il golf non ha squadre in campo né partite: lo stampo dice di leggere
**il circolo** al posto della squadra e **la gara** al posto della partita.

Alla fine della parte 0 ogni richiesta ha una scelta dell'utente scritta
qui, con le sue parole e la data, e le parti del codice sono elencate in
ordine. Nessun codice in questa parte.

## Cosa c'è già in `main` (letto il 2026-12-08, b5b1d59f)

**Lo sport c'è, la scorecard no.**

- `golf` è nel registro: il profilo dell'app
  `apps/mobile/src/sports/golf.ts` (⛳, allenamento Apple `.golf`, Health
  Connect 32, i numeri di una camminata sulla scheda), il contratto
  `packages/shared-types/src/sports/golf.ts` (`recordOnly`) e il server
  `services/api/shaperoute_api/sports/golf.py` («un giro si salva con la
  sua traccia» finché non c'è la scorecard).
- Nel pannello degli sport è **«Soon»** (`settings/sport.ts`,
  `fromProfile("golf", false)`), come gli altri cinque di 552.
- **La scorecard non esiste**: nessun codice di buche, colpi, putt o par.
  È la **parte C di TASK-552**, non ancora partita.

Le scelte di 552 che valgono già per il golf (dell'utente, 2026-12-04):

- scelta 8: scorecard buca per buca su 9 o 18 buche (colpi, putt, fairway
  preso, green in regolamento), a fine giro totale, sopra o sotto il par,
  birdie, par e bogey; buche e par da OpenStreetMap (`golf=hole`) o a mano
  la prima volta; in gioco la distanza dal green (davanti, centro, dietro)
  dove OSM ha il green; km a piedi, tempo, battito; il colpo si segna con
  un tocco, niente rilevamento automatico;
- scelta 9: la pagina «Rounds» (giri, miglior giro, media sul par);
- scelta 11: il post con la scorecard a griglia e i badge (primo par,
  primo birdie, giro sotto i 100 e i 90);
- scelta 6: nessun ruolo nel golf.

Questo task **non le rifà**: parte da lì e aggiunge il circolo, la gara e
tutto il giro di chi gioca insieme.

Da TASK-579 (ADR-0459), solo documenti: tabellino (A), squadra Gruppo
«Team» (B), campionati e club da Wikidata (C), bilanci e pagina del club
(D0, D), diretta testuale (E); il video in TASK-593.

## Contesto da leggere

- `tasks/TASK-579.md` (lo stampo) e ADR-0459, per grep in `DECISIONS.md`.
- `tasks/TASK-552.md`, scelte 6, 8, 9, 11 e la parte C; ADR-0436.
- `GRUPPI.md` §4 (ruoli), §11 (privacy).

## I fatti che pesano (prima delle domande)

Valgono quelli di TASK-579 («Persone private», «Minori», «Trasmettere le
partite»), non ripetuti qui. Per il golf in più:

**L'handicap è un dato personale.** L'handicap di gioco (sistema mondiale
WHS) e le classifiche federali dei tesserati li tiene la federazione di
ogni paese (in Italia la FIG): sono dati personali di persone private, non
un elenco pubblico da caricare. Un handicap dichiarato da chi gioca è un
suo dato, come il peso. MuW non può calcolare un handicap «ufficiale»: il
calcolo WHS vuole i giri registrati e certificati dalla federazione.

**Il gioco.** Si gioca in gruppi da due a quattro («flight»); in gara uno
segna i colpi dell'altro (il marcatore) e a fine giro si firmano le
scorecard. Le formule (medal, stableford, match play, a squadre) cambiano
come si conta. I circoli hanno soci, un segretario, un maestro (il «pro»),
un capitano e le gare di circolo ogni fine settimana.

**Minori.** Giovani e scuole di golf esistono ma pesano meno che nei
giochi di squadra; vale la regola della 579 senza cambi.

**Le fonti dei dati, le licenze, il costo** (indicativo, da ricontrollare
prima di spendere):

| Cosa | Fonte | Licenza / costo | Copertura |
| --- | --- | --- | --- |
| Campi da golf, buche, green, tee | OpenStreetMap (`leisure=golf_course`, `golf=hole`, `golf=green`, `golf=tee`) | ODbL, gratis, con attribuzione | i campi ci sono quasi tutti; le buche disegnate solo in una parte |
| Circoli e tornei famosi (i Major, i circuiti professionistici) | Wikidata | CC0, gratis | i circoli e i tornei noti |
| Storia del circolo | Wikipedia | CC BY-SA: fonte e link | i circoli noti |
| Dati dei campi (par, slope, course rating, lunghezze) e classifiche dei tornei professionistici | fornitori a pagamento (banche dati di campi, Sportradar e simili) | da decine di euro al mese a contratti | buona |
| Handicap e classifiche dei tesserati | federazioni (FIG in Italia) | dati personali, non riutilizzabili | — |
| Stemmi, loghi, foto | circoli, agenzie | marchi e diritti d'autore: licenze | — |
| Bilanci | i circoli sono ASD o società; alcune società depositano il bilancio | come in 579 D0 | pochi |

In breve: i campi ci sono gratis da OpenStreetMap; i giocatori e i loro
handicap no, e non vanno caricati; le gare di circolo le crea il circolo.

## Parte 0 — le scelte

Le otto domande di TASK-579, adattate al golf. Lo sport e la scorecard non
si chiedono qui: li hanno già decisi le scelte di 552.

1. **Il tabellino → la scorecard di tutto il flight.** Proposta: oltre
   alla propria scorecard (552 C), chi registra può segnare anche i colpi
   dei compagni di flight, buca per buca, come il marcatore in gara. I
   compagni con l'account compaiono col nome e ricevono la loro scorecard
   da accettare (e così entra nei loro giri); chi non ha l'account compare
   come «Giocatore 2», «Giocatore 3», senza nome. Lo vede chi vede il giro.
   **Previsione** (risposta dell'utente alla scelta 1 della 579, «Sì,
   così»): «Sì, così». Alternative: solo la propria scorecard; anche le
   statistiche di ogni colpo dei compagni (bastone, distanza).
2. **La posizione → dove è finito ogni colpo.** Proposta: il tocco che
   segna un colpo salva anche il punto GPS dove si è (552 non lo diceva):
   a fine giro, sulla mappa di ogni buca, la linea dei propri colpi e la
   distanza di ognuno. Solo i propri colpi: dei compagni nessuna
   posizione, il telefono segue solo chi lo porta.
   **Previsione** (scelta 2 della 579, «Sì, così»: posizioni + mappe
   condivise): «Sì, così». Alternative: solo la traccia del giro (come
   oggi); anche il bastone usato a ogni colpo.
3. **La squadra → il circolo.** Proposta: il circolo è un Gruppo come la
   squadra della 579 B, con sport `golf`: soci con l'account che accettano
   l'invito; ruoli segretario, maestro, capitano; le gare del circolo come
   le uscite di gruppo. Le squadre delle gare a squadre (interclub) sono
   un sottoinsieme dei soci, scelto per la gara. Niente schede di persone
   senza account.
   **Previsione** (scelta 3 della 579): «Sì, così». Alternativa scartata
   nella 579: soci caricati anche senza account.
4. **Minori, handicap e chi vede cosa.** Proposta: la regola dei minori
   della 579 senza cambi (anno di nascita, sotto i 14 anni fuori, 14–17
   mai visibili fuori dal circolo). In più l'handicap: lo scrive chi gioca,
   si mostra come «dichiarato», lo vedono solo i soci del circolo e i
   compagni di flight; nessun handicap importato dalla federazione,
   nessun calcolo «ufficiale».
   **Previsione** (scelta 4 della 579): «Sì, così», con la riga
   dell'handicap che la 579 non aveva. Su questa scelta **nessun codice
   parte da una previsione** (regola del Coordinatore).
5. **Campionati e giocatori già caricati → campi, circoli e tornei.**
   Proposta: nessun giocatore caricato da noi. Da OpenStreetMap tutti i
   campi del mondo con le buche dove sono disegnate (la base è già nella
   552 C); da Wikidata i circoli e i tornei noti, come schede che il
   circolo può rivendicare; gli altri circoli si creano da soli scegliendo
   il loro campo. Niente dati a pagamento (par, slope e rating si scrivono
   a mano dal circolo o da chi gioca).
   **Previsione** (scelta 5 della 579): «Sì, così».
6. **La pagina del circolo: storia, bilanci, presidente, dove si trova.**
   Proposta: la pagina del club della 579 D: il campo sulla mappa con le
   buche, storia propria o da Wikipedia con la fonte, presidente e
   consiglio col loro consenso, circolo «verificato».
   **Previsione** (scelta 6 della 579, «Bilanci coi numeri»): anche i
   numeri principali del bilancio dei circoli che lo depositano, dopo la
   verifica D0 della 579 allargata al golf; saranno pochi.
7. **Trasmettere → la classifica dal vivo di una gara.** Proposta: la
   diretta testuale della 579 E diventa la classifica di una gara di
   circolo che si aggiorna buca per buca mentre i marcatori segnano, con
   la push a chi segue il circolo; il video studiato in TASK-593.
   **Previsione** (scelta 7 della 579, «Studiare subito il video»): la
   classifica dal vivo qui; il video in TASK-593. Se 593 si allarga al golf
   lo chiede il Coordinatore all'utente, come per 580 e 581.
8. **Le parti e l'ordine.** Proposta: prima la scorecard di 552 (parte
   C), poi le parti qui sotto, ognuna dopo la sua gemella della 579. Il
   codice parte solo col sì dell'utente e un posto in coda, dopo i tre
   filoni.
   **Previsione** (scelta 8 della 579): «Sì, così».

## Le parti (proposta, se le previsioni sono confermate)

Nessuna è partita. Ognuna aspetta il sì dell'utente e un posto in coda;
prima del codice la lista dei file al Coordinatore.

- **Prima, fuori da questo task: TASK-552 C** — la propria scorecard, le
  buche da OSM, la distanza dal green. È della sessione di 552.
- **A — Il flight e i colpi** (scelte 1–2): le scorecard dei compagni,
  l'invito ad accettarla, la posizione di ogni colpo. Dopo la 552 C e la
  579 A.
- **B — Il circolo** (scelte 3–4): il Gruppo col golf come sport, i ruoli,
  l'handicap dichiarato. Aspetta la 579 B, la rilettura legale sui minori
  e la privacy (l'handicap è un dato nuovo).
- **C — Campi, circoli e tornei** (scelta 5): l'importazione della 579 C
  coi campi da OSM e le query Wikidata del golf.
- **D — La pagina del circolo** (scelta 6): sopra la 579 D.
- **E — Le gare e la classifica dal vivo** (scelta 7): la gara di circolo
  (formula medal o stableford, i flight) sopra le uscite di gruppo e la
  diretta della 579 E.
- **F — L'orologio**: i colpi dal polso sono già la parte F di 552.

### Cosa si riusa, senza duplicarlo

Della 579: il Gruppo come squadra (qui circolo), la regola dei minori,
l'importazione da Wikidata, la rivendicazione e la verifica, la pagina del
club, la diretta e le sue push. Della 552: la scorecard, le buche da OSM,
la pagina «Rounds», il post. Della TASK-495: le uscite di gruppo per le
gare. La 582 aggiunge solo quello che è del golf: il flight, i colpi sulla
mappa, l'handicap dichiarato, la gara con la sua formula.

## Incroci

- **TASK-552 C**: la scorecard viene prima; le buche da OSM sono sue.
- **TASK-579 e i gemelli 580, 581, 583**: ogni parte comune nasce una
  volta, nella 579. Con la 583: il circolo del tennis è lo stesso tipo di
  Gruppo; da disegnare insieme.
- **TASK-495 (Gruppi)**: il circolo e le gare come uscite.
- **TASK-593**: il video, se il Coordinatore lo allarga.
- **i18n** e **privacy** (app e sito): file condivisi, turni dal
  Coordinatore; l'handicap è una riga nuova della privacy.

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
docs/tasks/TASK-582.md   (nuovo)
```

Dopo la conferma, nello stesso branch: l'ADR in `docs/DECISIONS.md`. Le
parti A–F: la lista si manda al Coordinatore prima del codice.

## Fuori scope

- Qualsiasi codice, in questa parte.
- La propria scorecard (TASK-552 C).
- L'handicap ufficiale WHS e ogni dato della federazione.
- Comprare dati da un fornitore o firmare licenze.
- Il video in diretta (TASK-593).
- Dati di persone che non hanno l'account.

## Avanzamento

- 2026-12-08: parte 0 scritta con le previsioni, su `docs/TASK-582-part-0`
  da `main` b5b1d59f. Aspetta le conferme dell'utente.

## Esito

*(a fine task)*
