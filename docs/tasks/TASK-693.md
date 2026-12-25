# TASK-693 — Pesca sportiva: l'uscita, le catture e i posti segreti

**Stato**: Parte 0 aperta (2026-12-23): prima versione approvata, mancano
il bozzetto e i testi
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

## Punti del Coordinatore (2026-12-23)

**1. Dove stanno i posti.** Solo sul telefono, traccia compresa
(Q1, deciso dall'utente). File per account (`ownedFile`), quindi:
- *esci dall'account*: restano sul telefono, nascosti; tornano rientrando
  con lo stesso account;
- *cancelli l'account*: si cancellano, foto comprese (`forgetPhoneDataOf`
  in `account/phoneOwners.ts`: una riga per file, più le foto).

**2. D5 vale ovunque**, con un test per riga:

| Uscita dei dati | Cosa succede |
|---|---|
| Mappa del percorso condiviso (post, replay, video, immagine) | Non c'è: il post di pesca non ha mappa né traccia, solo il nome del lago (Q4) |
| Foto | Senza EXIF, quindi senza il luogo dello scatto (`shrinkPhoto`); mai offerte in «Photos of my activities» |
| Mappa Live, link dal vivo e tifo | Non offerti durante la pesca |
| Export GPX e Strava | Non offerti per la pesca |
| Copia dei dati (`/me/data-copy`) | La fa il server: contiene solo i post pubblicati. L'app dice che posti e catture stanno sul telefono |

Il check-in di sicurezza (TASK-597) oggi vuole un link dal vivo con la
mappa: in pesca non c'è (Q1).

Il nome del lago nel post è solo testo, mai coordinate. Da verificare nella
parte A da dove prenderlo senza rete e senza mandare la posizione al server;
se il laghetto non ha un nome, lo scrive l'utente o il post non lo dice.

**3. Un solo modulo di segnaposti** con TASK-687, concordato con la sua
sessione il 2026-12-23 (`TASK-687.md`, «Un modulo solo con la pesca», branch
`docs/TASK-687-part-0`, 87137e6d):
- `watermarks/` (687) ha il segno di base: id, sport, punto, precisione,
  istante. Bottone, mappa e lista ricevono sport, testo e icona da chi li
  usa; limite e vista sono per sport.
- `fishing/` (693) ha i dati del pesce, legati all'id del segno. Una
  cattura senza posizione sta solo qui, senza id di segno.
- Toccando un segno il modulo dà l'id e la pesca apre la sua scheda. Se il
  segno si elimina, foto e dati del pesce li toglie la pesca.
- Ogni sport vede solo i suoi segni. Mostrare in pesca quelli della canoa,
  o il contrario, sarebbe una scelta dell'utente.

**4. Niente consigli legali**: né misure, né periodi, né licenze, al lago o
al mare. L'app è un registro (D6). Il promemoria di licenza, fra le idee
per dopo, sarebbe solo una data scritta dall'utente.

**5. Registro degli sport** (TASK-376, `COME-AGGIUNGERE.md`): file
condivisi in «File toccati». Icona a linea nuova nello stile delle altre;
tinta della famiglia «acqua», da confermare col bozzetto.

## Da chiedere all'utente (una alla volta, con una proposta)

| # | Domanda | Proposta | Risposta |
|---|---|---|---|
| Q1 | La traccia dell'uscita: dove finisce | Resta sul telefono e al server non va: così il posto non può uscire per errore. Il post è di foto e pesce, senza mappa. In cambio, reinstallando l'app le uscite di pesca non tornano | **«Sì, solo telefono»** (2026-12-23), sapendo che in pesca non ci sono link dal vivo né check-in di sicurezza |
| Q2 | Le specie | Quindici più «altro» a mano: trota fario, iridea, marmorata, lacustre; salmerino, coregone, luccio, persico reale, persico trota, carpa, tinca, cavedano, scardola, anguilla, siluro. Le ultime usate in cima; niente riconoscimento dalla foto | **«Sì, va bene»** (2026-12-23) |
| Q3 | Quante foto per pesce | Fino a 3; la prima è la copertina. Restano sul telefono, ridotte; nel Feed solo quelle scelte, e prima di pubblicare l'app mostra quali (lo sfondo può far riconoscere il posto) | **«Sì, 3 foto»** (2026-12-25) |
| Q4 | Nel post si legge il nome del lago? | No; chi vuole lo scrive nel testo | **«No, mostralo»** (2026-12-25): il post dice il nome del lago. Punto e mappa restano fuori (D5) |
| Q7 | Quante catture al massimo (si chiede prima del bozzetto) | 1000, contate a parte dai 200 segni della canoa; al limite l'app lo dice e non toglie niente da sola | **«Sì, 1000»** (2026-12-25) |
| Q5 | Il bozzetto | Sette schermate: https://claude.ai/artifact/JAh3HXsB9gvAVKBX81p14z (sorgenti in `out/TASK-693/canvas/` del checkout principale): uscita con «Cattura», avviso della prima volta, dopo il tocco, scheda, «I miei posti», cosa vedono gli altri, post. Testi provvisori fino a Q6 | In attesa (2026-12-25) |
| Q6 | I testi nelle cinque lingue, compresa la frase sul libretto | In chiaro in chat, dopo il bozzetto | — |

## Cosa fare (da fissare dopo Q1–Q6)

- **A**: lo sport nei registri, spento; `fishing/catches.ts` (funzioni
  pure) e `fishing/catchStore.ts`; il bottone «Catch». Si
  controlla se servono contratto, API e migrazione; il numero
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

Parte 0: `docs/tasks/TASK-693.md`. Per il codice, previsti e da ricontrollare
su `main` prima di partire; la lista definitiva va al Coordinatore.

```
apps/mobile/src/fishing/                     (nuova, coi suoi test)
apps/mobile/src/sports/fishing.ts            (nuovo)
packages/shared-types/src/sports/fishing.ts  (nuovo)
apps/mobile/assets/ui/sports/                (icona nuova)
```

Condivisi, una riga o poco più ciascuno:

```
packages/shared-types/src/sports/index.ts
packages/shared-types/fixtures/{run-activities,reads}.json
apps/mobile/src/sports/index.ts
apps/mobile/src/settings/sport.ts            (e la famiglia dello sport)
apps/mobile/src/sportmode/sportMode.ts
apps/mobile/src/sportSigns/sportIcons.ts
apps/mobile/src/social/PublicParts.tsx
apps/mobile/src/account/phoneOwners.ts
apps/mobile/src/i18n/{de,es,fr,it}.ts
```

Da verificare all'inizio della parte A: `services/api/shaperoute_api/`
(`sports/`, `activities.py`, `reads.py`) e una migrazione. La traccia non va
al server (Q1), ma uno sport nel contratto oggi esiste anche nell'API: si
cerca la via più piccola.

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
