# TASK-642 — «Import several flights»: tanti file IGC in una volta (parapendio)

**Stato**: Done (2026-12-25) · parte 0 (2026-12-22), A #2426, B #2464:
acceso per tutti dopo la prova dell'utente sul telefono
**Fase**: 5 · **Branch**: `docs/TASK-642-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti), poi
`feat/TASK-642-<parte>-…` per ogni parte
**ADR**: nessuna nuova (proposta) · le scelte dell'utente vanno in
`IMPORTAZIONI.md` §3 come precisazione di ADR-0272 e ADR-0388 F.
Nessuna migrazione, nessun server, nessun nativo (il selettore dei file
accetta già `multiple: true`), nessuna frase della privacy (gli import da
file ci sono già, TASK-312 B).
**Dipende da**: TASK-312 B (import di un file), TASK-479 F1 (IGC), TASK-617
(libretto, acceso con #2404): tutti in `main`.

## Da dove viene

Proposta 1 dello studio di prodotto del 2026-12-22 (round 6). L'utente:
«Sì, tutte e 5». Numero 642 dal registro del Coordinatore. TASK-312 «Fuori
scope» elencava «Caricare più file insieme»: fuori da quel task, non una
scelta contraria dell'utente; qui il punto si riapre solo per il
parapendio.

## Obiettivo

Un pilota che arriva a MuW con anni di voli in IGC li porta tutti in una
volta: sceglie molti file in «Files», MuW li aggiunge uno dopo l'altro
senza il modulo di ogni volo, salta i doppioni e alla fine dice quanti
voli sono entrati, quanti c'erano già e quanti non si leggono. I voli
entrano nel libretto (617), nei record e nello storico dei decolli, così i
totali «di sempre» sono veri dal primo giorno.

## Cosa c'è già (letto nel codice, `main` 56c0855e)

- **La scelta del file**: `imports/pickActivityFile.ts`, `multiple: false`,
  un file per volta, copiato nella cache e cancellato dopo la lettura;
  `MAX_FILE_BYTES` 25 MB.
- **La lettura**: `imports/importFile.ts` `importedRun(bytes)` →
  `ImportOutcome` (`ok` con `ImportedRun` o `problem`); per un IGC
  `imported.flight` (i fix interi) e lo sport `paragliding`.
- **I doppioni**: la chiave è `activityKey(primo punto)` (orario + lat/lon
  al 1e-5); `useActivitiesDoor().alreadyKept(id)` guarda la coda sul
  telefono, la lista e, per chiave, l'API. Oggi: «Already in My
  activities.».
- **Il salvataggio**: `AddPastActivity.tsx` passa dal modulo `RunEnd`
  (titolo, foto, sport, chi la vede); «Save» → `toDrawing(scelta)` +
  `recordImported(run)` + `keepFlight("igc", fix)`.
- **I limiti**: la coda d'invio tiene al più **20** attività per account
  (`outbox.ts` `MAX_WAITING`; oltre, `keepWaiting` dice `full`); l'archivio
  dei voli completi sul telefono tiene i **100** più recenti
  (`air/flightArchive.ts` `MAX_FLIGHTS`, ~400 KB l'uno).
- **Il libretto** (617) legge `GET /me/activities` e conta `paragliding`,
  importati da IGC compresi; si riscarica quando cambia il conto delle
  attività.

## Come si fa (deciso dall'agente su delega dell'utente)

- **Una coda sul telefono, un volo alla volta**: si legge un file, si
  controlla il doppione, si mette in coda d'invio; quando la coda d'invio
  ha già 20 attività si aspetta che scenda (`waiting` del door) invece di
  riempirla. Senza rete la coda si ferma e riprende da sola; «Stop» la
  ferma: i voli già aggiunti restano.
- **Senza modulo e senza disegno** (parte A): ogni volo va con
  `recordImported`, il percorso di un import singolo, ma senza disegno
  (`toDrawing(null)`) e con `activity: "paragliding"` nella richiesta
  della corsa. Una corsa senza disegno è `only_me` per l'API (`API.md`),
  quindi mai nel Feed; e un PUT su una chiave già salvata lascia la corsa
  com'era (`activities.py`, `save`): un doppione che il controllo non ha
  visto, senza rete, non cambia titolo né visibilità di un volo già
  pubblicato. Nessuna foto.
- **I file non si tengono**: ogni file è letto e la sua copia nella cache
  cancellata subito, come oggi; nessun file resta dopo la coda.
- **Privacy** (visto dal Coordinatore il 2026-12-22): i file restano sul
  telefono e non salgono mai; ogni volo sale per la stessa porta di un
  import singolo (`recordImported` → coda d'invio → `PUT
  /me/activities/{key}`), con gli stessi dati. Per questo nessuna frase
  nuova nella privacy.
- **L'archivio dei voli**: ogni IGC va anche in `keepFlight("igc", …)`
  con la regola di sempre (restano i 100 più recenti): importare 300 voli
  vecchi non toglie i voli recenti.
- **File nuovi dove si può**: `pickActivityFile.ts` non cambia (lo legge
  anche la proposta 2 del round 6, l'import da Strong/Hevy): la scelta di
  più file va in un file nuovo; `AddPastActivity.tsx` cambia solo per la
  voce nuova; `activitiesDoor.ts` non cambia.
- **Interruttore**: `imports/severalFlightsSwitch.ts`, spento fino alla
  parte B.

## Domande all'utente (una alla volta, con la proposta)

1. **Dove e quanti.** Proposta: in «Add past activity» (My activities) e
   nel «From a file» del «+» del Feed, una voce «Import several flights»
   sotto «From a file»; al più **100 file** per volta; solo IGC (GPX/FIT degli altri sport no,
   per ora).
   **Risposta dell'utente (2026-12-22): «Sì»** — voce «Import several
   flights» sotto «From a file», in «My activities» e nel «+» del Feed;
   al più 100 file per volta; solo IGC.
2. **Chi li vede e il Feed.** Proposta: tutti «Only me», mai nel Feed,
   nessuna notifica agli amici; si cambiano uno per uno dal volo, come
   oggi.
   **Risposta dell'utente (2026-12-22): «Sì»** — tutti «Only me», mai nel
   Feed, nessuna notifica; si cambiano uno per uno dal volo.
3. **Cos'è un doppione.** Proposta: lo stesso primo punto (orario e
   posizione), la regola di oggi; anche lo stesso file scelto due volte
   nella stessa scelta conta una volta.
   **Risposta dell'utente (2026-12-22): «Sì»** — la regola di oggi (stesso
   primo punto); niente controllo dei voli che si sovrappongono nel tempo
   (lo stesso volo registrato con MuW e col vario può entrare due volte).
4. **Il riepilogo.** Proposta: durante, «Importing 12 of 50…» e «Stop»;
   alla fine «34 flights added · 3 already in My activities · 1 not read»,
   con l'elenco dei nomi dei file non letti e il perché; nessun badge o
   record «nuovo» annunciato per i voli importati.
   **Risposta dell'utente (2026-12-22): «Sì»** — conteggio durante con
   «Stop» (ferma dopo il volo in corso, gli aggiunti restano), totali alla
   fine, elenco dei file non letti col nome e il perché; nessun badge o
   record annunciato, i totali del libretto si aggiornano in silenzio.
5. **I testi** nelle cinque lingue (en/it/de/fr/es), scritti per intero in
   chat e approvati prima del codice.
   **Risposta dell'utente (2026-12-22): «Approvo tutto»** — la tabella
   sotto.

## I testi (approvati dall'utente il 2026-12-22, «Approvo tutto»)

Già nell'app e riusati: «From a file», «Stop», «OK», i perché di un file
non letto (`importFile.ts`, PROBLEMS). Nuovi (i plurali con `tPlural`):

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | Import several flights | Importa più voli | Mehrere Flüge importieren | Importer plusieurs vols | Importar varios vuelos |
| 2 | Up to 100 IGC files at once. They are added as Only me and stay out of the Feed. | Fino a 100 file IGC in una volta. Entrano come Solo io e restano fuori dal Feed. | Bis zu 100 IGC-Dateien auf einmal. Sie kommen als Nur ich dazu und bleiben aus dem Feed. | Jusqu'à 100 fichiers IGC à la fois. Ils sont ajoutés en Moi seulement et restent hors du Feed. | Hasta 100 archivos IGC a la vez. Se añaden como Solo yo y quedan fuera del Feed. |
| 3 | Choose up to 100 files at once. | Scegli al massimo 100 file per volta. | Wähle höchstens 100 Dateien auf einmal. | Choisis au plus 100 fichiers à la fois. | Elige como máximo 100 archivos a la vez. |
| 4 | Importing {done} of {total}… | Importo {done} di {total}… | Importiere {done} von {total}… | Import de {done} sur {total}… | Importando {done} de {total}… |
| 5 | Waiting for a connection… | In attesa di connessione… | Warte auf eine Verbindung… | En attente de connexion… | Esperando conexión… |
| 6 | Import stopped | Importazione fermata | Import gestoppt | Import arrêté | Importación detenida |
| 7a | {count} flight added | {count} volo aggiunto | {count} Flug hinzugefügt | {count} vol ajouté | {count} vuelo añadido |
| 7b | {count} flights added | {count} voli aggiunti | {count} Flüge hinzugefügt | {count} vols ajoutés | {count} vuelos añadidos |
| 8 | {count} already in My activities | {count} già in Le mie attività | {count} schon in Meine Aktivitäten | {count} déjà dans Mes activités | {count} ya en Mis actividades |
| 9a | {count} file not read | {count} file non letto | {count} Datei nicht gelesen | {count} fichier non lu | {count} archivo no leído |
| 9b | {count} files not read | {count} file non letti | {count} Dateien nicht gelesen | {count} fichiers non lus | {count} archivos no leídos |
| 10 | Files not read | File non letti | Nicht gelesene Dateien | Fichiers non lus | Archivos no leídos |
| 11 | This is not an IGC file. | Questo non è un file IGC. | Das ist keine IGC-Datei. | Ce n'est pas un fichier IGC. | Este no es un archivo IGC. |

Righe 9a/9b e 11 ritoccate durante la parte A e approvate dall'utente il
2026-12-22 («Approvo»): in inglese singolare e plurale di «{count} not
read» erano la stessa chiave; la 11 è il perché di un GPX o FIT scelto fra
i voli.

Le righe 7–9 stanno su una riga unita da « · ».

## Le parti

- **0** — questo file, le risposte, i testi (`IMPORTAZIONI.md` §3).
- **A** — la scelta di più file, la coda (un file alla volta, «Stop»,
  riprende senza rete), il riepilogo; dietro l'interruttore spento; test
  deterministici della coda con file e door finti.
- **B** — accensione, dopo la prova sul telefono col sì dell'utente.

## Criteri di accettazione (parte A)

- [x] Con l'interruttore spento nulla cambia in «Add past activity» né nel
      «+» del Feed.
- [x] Acceso: scelti N file IGC, ognuno è letto una volta, i doppioni
      (già salvati o ripetuti nella scelta) sono saltati e contati, i non
      letti contati col perché; il riepilogo somma a N.
- [x] Mai più di 20 attività nella coda d'invio per colpa della coda;
      «Stop» ferma dopo il volo in corso, gli aggiunti restano.
- [x] Ogni volo aggiunto ha sport `paragliding`, visibilità `only_me` e
      `source: "file"`; nessuno va nel Feed, nessuna notifica.
- [x] Oltre il tetto per volta, la scelta è rifiutata con il testo
      approvato.
- [x] Testi nelle cinque lingue; test verdi (solo i file toccati).

## File toccati (previsti, parte A)

```
apps/mobile/src/imports/pickFlightFiles.ts          (nuovo)
apps/mobile/src/imports/pickFlightFiles.test.ts     (nuovo)
apps/mobile/src/imports/flightQueue.ts              (nuovo)
apps/mobile/src/imports/flightQueue.test.ts         (nuovo)
apps/mobile/src/imports/ImportSeveralFlights.tsx    (nuovo)
apps/mobile/src/imports/ImportSeveralFlights.test.tsx (nuovo)
apps/mobile/src/imports/severalFlightsSwitch.ts     (nuovo)
apps/mobile/src/imports/AddPastActivity.tsx         (la voce nuova)
apps/mobile/src/i18n/*                              (al turno dell'i18n)
docs/IMPORTAZIONI.md                                (§3, nel lotto dei documenti)
```

## Fuori scope

- GPX, TCX, FIT degli altri sport in blocco; l'archivio intero di Strava.
- Leggere gli zip; leggere il nome della vela o del pilota dal file
  (`HFGTY`, `HFPLT`): l'attrezzatura si dà a mano, come oggi.
- Cambiare in blocco chi vede i voli importati.
- Toccare la coda d'invio (`outbox.ts`) o il door (`activitiesDoor.ts`).

## Esito

Fatto il 2026-12-25. «Import several flights» sotto «From a file»: fino a
100 IGC in una volta, ognuno «Only me» senza disegno e con `activity:
"paragliding"`, i doppioni saltati, «Stop», il riepilogo coi file non
letti (A #2426, `main` a4fe0588). Prima acceso solo nell'app di prova dei
tester (#2525); l'utente l'ha provato sul telefono e ha detto «Sì, per
tutti» (B #2464). Il limite del server (30 POST al minuto per client) non
tocca un import, che è un GET e dei PUT. Esce con il prossimo OTA.
