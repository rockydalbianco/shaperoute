# TASK-547 — Strava: la firma con l'indirizzo, il poster, «sgrava» fuori dai nomi dei file

**Stato**: In corso
**Fase**: 5 · **Branch**: `feat/TASK-547-strava-signature-gpx-names` (server),
`feat/TASK-547-strava-poster-hint` (app), `docs/TASK-547-strava-muw-names`

## Obiettivo

Chi guarda su Strava un'attività mandata da MuW trova l'indirizzo di MuW, chi
l'ha mandata sa come metterci il poster, e il vecchio nome «Sgrava» non
compare più in niente che l'utente vede.

## Contesto

Chiesto dall'utente il 2026-12-03: «c'è un modo per caricare l'attività
direttamente su Strava? Con tutti i loghi, MuW eccetera», poi «ok procedi e
migliora questa sezione, fai del tuo meglio, e vedi di togliere sgrava da
tutte le sezioni». Numero e lista dei file dal Coordinatore; nessuna ADR
nuova, è una precisazione di ADR-0156.

Cosa c'era già, visto su `main` (`442e1538`):

- «Send to Strava» carica la corsa fatta (ADR-0156), con nome automatico e,
  dal post, emoji e risultati come testo (ADR-0194);
- la firma era già «Drawn with MuW» / «Recorded with MuW»;
- la pagina del post dice già che la foto si aggiunge a mano
  (`StravaPostRow.tsx`); il menu «…» di una corsa in «My activities» no;
- «sgrava» visibile restava solo nel nome dei file GPX.

Cosa Strava non permette (ADR-0170, ADR-0194): foto, immagini e loghi
dall'API. Di MuW su un'attività restano nome e descrizione.

## Cosa fare

1. **Server** (PR #1888): la firma diventa «Drawn with MuW ·
   https://getmuw.app» / «Recorded with MuW · https://getmuw.app»
   (`strava.py`); `gpx_file_name` scrive `muw-…` (`app.py`).
2. **App** (PR #1889): sotto «View on Strava» / «This run is on Strava.»
   la riga «Strava takes no pictures from other apps: make your poster with
   «Share», keep it in Photos and add it there.» (`StravaActivityRow.tsx`),
   in it, de, es, fr; il nome di riserva del GPX è `muw.gpx` (`api/gpx.ts`).
3. **Documenti** (questo ramo): `API.md`, `GPX.md`, `UI.md`, la precisazione
   di ADR-0156.

## Criteri di accettazione

- [x] Un'attività mandata a Strava finisce con la riga di MuW e il suo
      indirizzo scritto intero (`test_strava.py`).
- [x] Il GPX di un percorso esce come `muw-<forma>-<km>-<data>.gpx`
      (`test_gpx.py`, `test_images.py`, `test_outline_edits.py`,
      `test_paddling.py`).
- [x] In «My activities» la riga del poster si vede solo per una corsa che è
      su Strava, anche subito dopo «Send to Strava»
      (`StravaActivityRow.test.tsx`).
- [x] Senza un nome dall'API il file è `muw.gpx` (`gpx.test.ts`).
- [ ] CI verde sulle due PR.
- [ ] Le foto della riga nuova sul simulatore, e il sì dell'utente ai due
      testi (firma e riga): li chiede il Coordinatore prima della merge.

## File toccati

```
services/api/shaperoute_api/strava.py
services/api/shaperoute_api/app.py            (solo gpx_file_name)
services/api/tests/test_strava.py
services/api/tests/test_gpx.py
services/api/tests/test_images.py
services/api/tests/test_outline_edits.py
services/api/tests/test_paddling.py
apps/mobile/src/api/gpx.ts
apps/mobile/src/api/gpx.test.ts
apps/mobile/src/strava/StravaActivityRow.tsx
apps/mobile/src/strava/StravaActivityRow.test.tsx   (nuovo)
apps/mobile/src/i18n/it.ts, de.ts, es.ts, fr.ts
docs/tasks/TASK-547.md, docs/API.md, docs/GPX.md, docs/UI.md,
docs/DECISIONS.md, docs/STATUS.md
```

## Fuori scope

- L'identificativo dell'app sugli store (`com.lppl1316.sgrava`) e i suoi
  derivati (Watch, Live Activity, `apple-app-site-association`): cambiarlo
  vuol dire un'app nuova sull'App Store.
- I nomi interni che nessuno vede: `window.sgrava` della pagina del motore,
  il formato `sgrava-zone` delle zone, le cartelle `sgrava-db/` e
  `sgrava-insights/` dei backup, i commenti nel codice di altri task, i nomi
  di file nei test dell'app che fingono una risposta dell'API.
- «Sgrava» nei documenti del progetto (`CLAUDE.md`, 50 file in `docs/`): è
  storia del progetto, non la vede chi usa l'app.
- Nome e icona dell'app Strava su `strava.com/settings/api`, e la revisione
  di Strava per collegare più di un atleta (`tasks/TASK-187.md`): sono
  dell'utente.
- Mandare a Strava il poster: l'API di Strava non prende immagini.

## Cosa resta

- Merge delle due PR: dal Coordinatore, col sì dell'utente ai testi e le
  foto della riga.
- Dopo #1888: un passo sul server (del Coordinatore, lanciato dall'utente).
  Solo allora si vede se Strava rende l'indirizzo un link che si tocca: non
  verificato.
- Dopo #1889: un OTA, e uno sguardo dell'utente al menu «…» di una corsa
  già su Strava.

## Esito

*(a fine task)*
