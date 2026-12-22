# TASK-693 — Pesca sportiva: l'uscita, le catture e i posti segreti

**Stato**: Parte 0 aperta (2026-12-23): prima versione approvata, mancano
le scelte Q1–Q6, il bozzetto e i testi
**Fase**: 0 documenti · A sport e catture (spento) · B foto e «I miei posti»
· C post nel Feed · D foto delle schermate, sì dell'utente, accensione
**Branch**: documenti su `docs/TASK-693-part-0` · ADR-0501 · il codice
parte quando lo dice il Coordinatore, dopo la base di TASK-687

## Obiettivo

Chi pesca al lago registra l'uscita, segna con un tocco dove ha preso un
pesce, ci mette la foto e ritrova i suoi posti la volta dopo, senza che
nessun altro li veda.

## Da dove viene

Richiesta dell'utente (2026-12-23): lo sport «pesca sportiva» sui laghetti,
coi posti dove si è pescato e le foto, più suggerimenti, «poi anche
caccia». Proposta fatta in chat; risposta: «Sì, preparalo».

## Deciso dall'utente (non si richiede)

| # | Scelta |
|---|---|
| D1 | Sport «Fishing», registrato senza forma: tempo, lago e posizione |
| D2 | Bottone «Catch»: un tocco e il posto resta segnato sulla mappa |
| D3 | Scheda del pesce: foto, specie, lunghezza, peso, esca, tenuto o rilasciato. Si completa anche dopo |
| D4 | «I miei posti»: sulla mappa delle uscite dopo, anche senza rete |
| D5 | I posti li vede solo chi li ha segnati. Nel Feed escono la foto e il pesce, mai il punto né la mappa |
| D6 | Niente misure minime né periodi di divieto; l'app dice che non sostituisce il libretto |

## Cosa c'è oggi (letto su `origin/main`, 2026-12-23)

- **Nessuna pesca** nell'app, nell'API o nei task.
- **Sport registrati senza forma**: `RecordedSport` (`recordOnly`), per
  esempio `windsurfing`. La ricetta è `docs/sports/COME-AGGIUNGERE.md`.
- **Il post di uno sport col GPS mostra la sua mappa**: cercando nel codice
  non ho trovato un modo di nasconderla. Senza mappa sono i post di sole
  foto (`photo_posts.py`) e gli sport `trackless`. D5 quindi non viene
  gratis: vedi Q1.
- **Segnaposti**: quelli di TASK-687 (`watermarks/`) sono previsti, non
  ancora scritti. Oggi li ha solo il parapendio.
- **Foto**: `social/pickDrawingPhoto.ts` sceglie o scatta, riduce a 1080 px
  e toglie l'EXIF, quindi anche il luogo dello scatto.
- **File sul telefono**: `storage/keptList.ts` per la lista,
  `account/phoneOwners.ts` per i file di un account.

## Proposte dell'agente, da confermare nella parte 0

- Catture, posti e foto non pubblicate restano sul telefono. Conseguenza da
  dire all'utente: senza una copia del telefono, cambiandolo si perdono.
- «Catch» salva posizione, ora e precisione, vibra e offre «annulla». Senza
  posizione la cattura si salva lo stesso, senza punto, e l'app lo dice.
- Tutti i campi della scheda sono facoltativi.
- Lunghezza e peso si tengono in metri e chilogrammi; si mostrano in cm e
  kg, o in pollici e libbre.
- D5 vale per ogni uscita dei dati: post, GPX, Strava, link dal vivo, mappa
  Live, replay, «Photos of my activities». La parte A li elenca uno per uno
  con un test.

## Da chiedere all'utente (una alla volta, con una proposta)

| # | Domanda | Proposta | Risposta |
|---|---|---|---|
| Q1 | La traccia dell'uscita: dove finisce | Resta sul telefono e al server non va: così il posto non può uscire per errore. Il post è di foto e pesce, senza mappa. In cambio, reinstallando l'app le uscite di pesca non tornano | — |
| Q2 | Le specie | Una lista breve dei pesci dei nostri laghi, nelle cinque lingue, più «altro» a mano; niente riconoscimento dalla foto | — |
| Q3 | Quante foto per pesce | Fino a 3 | — |
| Q4 | Nel post si legge il nome del lago? | No; chi vuole lo scrive nel testo | — |
| Q5 | Il bozzetto: uscita con «Catch», scheda, «I miei posti», post | Da fare dopo Q1–Q4 | — |
| Q6 | I testi nelle cinque lingue, compresa la frase sul libretto | In chiaro in chat, dopo il bozzetto | — |

## Cosa fare (da fissare dopo Q1–Q6)

- **A**: lo sport nei registri, spento; `fishing/catches.ts` (funzioni
  pure) e `fishing/catchStore.ts`; il bottone «Catch». Se Q1 è «sì», si
  controlla se servono comunque contratto, API e migrazione; il numero
  della migrazione si chiede solo allora.
- **B**: la scheda del pesce con le foto; «I miei posti» sulla mappa e in
  una lista.
- **C**: il post nel Feed, con foto e pesce.
- **D**: foto nel simulatore al turno del Coordinatore → sì dell'utente →
  accensione.

## Criteri di accettazione

- [ ] Un tocco su «Catch» salva la cattura alla posizione attuale.
- [ ] In modalità aereo si salva, si completa, si elimina e si rilegge.
- [ ] Chiusa e riaperta l'app, uscita, catture e foto ci sono ancora.
- [ ] La scheda si completa anche a uscita finita.
- [ ] I posti compaiono nelle uscite dopo, solo per lo stesso account.
- [ ] Nessuna coordinata di uscita o cattura in post, GPX, Strava, link dal
      vivo, mappa Live, replay; le foto escono senza EXIF.
- [ ] La frase sul libretto si vede prima della prima cattura.
- [ ] Con l'interruttore spento l'app è come prima.

## File toccati

Parte 0: `docs/tasks/TASK-693.md`. La lista del codice va al Coordinatore
dopo Q1–Q6: `apps/mobile/src/fishing/` (nuova) e le righe nei registri.

## Fuori scope

- **Idee per dopo**, proposte in chat e non ancora scelte, in ordine:
  record per specie e per lago; meteo e ora di ogni cattura; i miei laghi;
  promemoria di licenza e permesso; gara tra amici in un gruppo.
- **Caccia**: task a parte, non ancora approvato e senza numero. Proposto
  un diario privato, senza foto di animali abbattuti nel Feed e senza
  posizione in diretta. Da controllare prima le regole di Google Play.
- Regolamenti di pesca, vendita di permessi, posti di altri pescatori.

## Esito

*(a fine task)*
