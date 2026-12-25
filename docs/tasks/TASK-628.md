# TASK-628 — La lista dei controlli prima del decollo (parapendio)

**Stato**: Done · 2026-12-22 · A #2390, B #2394, correzioni #2399 e
#2405, accensione C #2409; uscito con l'OTA 48 (vedi «Esito»)
**Fase**: 5 · **Branch**: `docs/TASK-628-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti), poi
`feat/TASK-628-<parte>-…` per ogni parte
**ADR**: nessuna nuova · precisazione di ADR-0388 (vedi `DECISIONS.md`,
«ADR-0388, precisazione (TASK-628)»), come 622 e 625.
Nessuna migrazione, nessun server, nessun nativo, nessuna frase della
privacy (tutto sul telefono).
**Dipende da**: TASK-305 R5b e TASK-523 G4 («Ready to fly», in `main`);
TASK-622 A (la riga del tramonto in «Ready to fly», in `main`).

## Da dove viene

Proposta 1 dello studio di prodotto del 2026-12-21 (sola lettura, controllo
dei doppioni: «checklist», «pre-flight», «packing» assenti in app e server;
nei task «checklist» solo in TASK-150 (AdMob), «pre-flight» solo in
TASK-594 (CORS); TASK-494, congelato, parla delle scadenze della vela, non
del controllo prima del volo; nessuna PR, nessun branch). L'utente: «Sì,
tutte», poi «avvia la lista» per questa. Numero 628 dal registro del
Coordinatore (2026-12-21).

## Regole dal Coordinatore (2026-12-21)

- La lista dei file va bene in linea di massima.
- `ReadyToFly.tsx` e `FlightPage.tsx` vanno a turno (in volo 625 B e le
  accensioni di 615, 617, 622): a parte 0 chiusa, prima di scrivere, si
  chiede «turno ReadyToFly». i18n al turno.
- Il commit finale della parte 0 va al Coordinatore per il lotto docs.

## Obiettivo

In «Ready to fly» il pilota ha la **sua** lista dei controlli prima del
decollo (il «5 punti» delle scuole: imbrago, emergenza, casco, cordini,
radio…) da spuntare uno per uno col telefono già in mano. È uno strumento,
non un consiglio: MuW non controlla l'attrezzatura, non dice mai «puoi
decollare» e non blocca mai il decollo (ADR-0388: numeri, mai giudizi; il
richiamo di 479 «not a certified flight instrument»).

## Cosa c'è già (letto nel codice, `main` 18795504)

- **«Ready to fly»** (`air/ReadyToFly.tsx`): la scheda indaco
  (`ui/HeroCard`) col quadrato del parapendio e il titolo, la riga del GPS
  (`useGpsAccuracy.gpsLine`), la riga del tramonto dietro
  `SUNSET_ON` (622 A), il vento in quota (`WindCard`); sotto la scheda,
  con un account, «Share live at start» (`liveAtStart.ts`). La scheda non
  c'è senza GPS **e** senza account (`FlightPage.tsx`, `ready`).
- **L'inizio di un volo**: `liveAtStart.useStartLiveAtStart` vede la fine
  del conto alla rovescia (`navigation/runControl`, «countdown» →
  «running») per gli sport di volo; la chiama `screens/FreeRunScreen.tsx`.
- **Le preferenze sul telefono**: `storage/keptList` (scrittura sicura con
  la copia), lo schema di `air/glidePrefs.ts`, `air/liveAtStart.ts`
  (`useSyncExternalStore`).
- **Gli interruttori**: `air/sunsetSwitch.ts`, `air/landingSpotSwitch.ts`,
  `air/logbookSwitch.ts` (una costante `false`, una riga per accendere).
- **Il foglio dal basso**: `ui/SheetModal.tsx`.
- **Il richiamo prima del primo volo**: `air/flightNotice.ts` («Before you
  fly»), che resta com'è.
- **Nessun PR aperto** tocca `air/ReadyToFly.tsx`, `air/FlightPage.tsx`,
  `air/liveAtStart.ts` (controllato il 2026-12-21).

## Domande all'utente (una alla volta, con la proposta)

1. **Le voci di partenza.** Proposta: la lista arriva già piena, sei voci
   nel loro ordine: cosciali e pettorale chiusi; moschettoni chiusi;
   maniglia e spina dell'emergenza al loro posto; casco allacciato;
   cordini liberi e bretelle dritte; radio accesa.
2. **Modificare la lista.** Proposta: sì — aggiungere, togliere, spostare,
   rinominare; al più 12 voci; «Restore defaults» per tornare alle sei.
3. **Quando si azzera.** Proposta: le spunte si tolgono alla fine del
   conto alla rovescia di ogni volo e, comunque, a ogni giorno nuovo.
4. **Se non è tutto spuntato.** Proposta: nulla — nessun avviso, nessun
   blocco, nessun suono al decollo; nessun segno nel volo, nel libretto o
   nel post.
5. **Dove sta in «Ready to fly».** Proposta: una riga «Pre-flight check ·
   2/6» in fondo alla scheda, sotto il vento; toccandola si apre un foglio
   dal basso con la lista da spuntare; tutto spuntato, «Pre-flight check ·
   6/6» col segno ✓ indaco. Sotto la lista una riga piccola: «Your own
   list. MuW does not check your gear.»
6. **I testi** nelle cinque lingue, scritti per intero nella domanda.

### Risposte dell'utente

1. **Le voci di partenza** (2026-12-21): «Sì, queste sei» — la lista
   arriva piena, in quest'ordine: cosciali e pettorale chiusi; moschettoni
   chiusi; maniglia e spina dell'emergenza al loro posto; casco
   allacciato; cordini liberi e bretelle dritte; radio accesa.
2. **Modificare la lista** (2026-12-21): «Sì, così» — aggiungere,
   togliere, spostare, rinominare; al più 12 voci; «Restore defaults»
   torna alle sei. Arriva con B; l'accensione (C) dopo B.
3. **Quando si azzera** (2026-12-21, scritta a Pompo e girata qui):
   «Sì, così» — le spunte si tolgono alla fine del conto alla rovescia di
   ogni volo e a ogni giorno nuovo; le voci restano.
4. **Se non è tutto spuntato** (2026-12-21): «Sì, così» — nulla: nessun
   avviso, blocco o suono al decollo; nessun segno nel volo, nel libretto
   o nel post; sulla riga solo il conto («4/6»).
5. **Dove sta** (2026-12-21): «Sì, così» — la riga «Pre-flight check ·
   2/6» in fondo alla scheda di «Ready to fly», sotto il vento; il tocco
   apre un foglio dal basso con la lista; tutto spuntato «6/6» col segno ✓
   indaco; sotto la lista la riga «la tua lista»; la scheda c'è anche
   senza GPS e senza account.
6. **I testi** (2026-12-21): «Sì, approvo» — i 10 testi della tabella
   sotto, scritti per intero nella domanda.

## Testi (approvati dall'utente il 2026-12-21, cinque lingue)

In francese col «tu» (TASK-590 B1). La riga si legge «{1} · 2/6»: il
conto non è un testo. Le righe 3–8 sono le voci di partenza (seguono la
lingua del telefono finché il pilota non le riscrive); 9–10 servono a B
(il bottone e il testo grigio del campo vuoto).

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | Pre-flight check | Controlli pre-decollo | Startcheck | Vérifications prévol | Revisión prevuelo |
| 2 | Your own list. MuW does not check your gear. | La tua lista. MuW non controlla la tua attrezzatura. | Deine eigene Liste. MuW prüft deine Ausrüstung nicht. | Ta propre liste. MuW ne vérifie pas ton matériel. | Tu propia lista. MuW no revisa tu equipo. |
| 3 | Leg and chest straps closed | Cosciali e pettorale chiusi | Bein- und Brustgurt geschlossen | Cuissards et ventrale fermés | Perneras y ventral cerradas |
| 4 | Carabiners locked | Moschettoni chiusi | Karabiner verschlossen | Mousquetons verrouillés | Mosquetones cerrados |
| 5 | Reserve handle and pin in place | Maniglia e spina dell'emergenza al loro posto | Rettergriff und Splint sitzen | Poignée et goupille du secours en place | Asa y pasador del reserva en su sitio |
| 6 | Helmet strapped | Casco allacciato | Helm geschlossen | Casque attaché | Casco abrochado |
| 7 | Lines clear, risers untwisted | Cordini liberi e bretelle dritte | Leinen frei, Tragegurte nicht verdreht | Suspentes dégagées, élévateurs non vrillés | Líneas libres, bandas sin cruzar |
| 8 | Radio on | Radio accesa | Funk an | Radio allumée | Radio encendida |
| 9 | Add an item | Aggiungi una voce | Punkt hinzufügen | Ajouter un point | Añadir un punto |
| 10 | New item | Nuova voce | Neuer Punkt | Nouveau point | Nuevo punto |

Già tradotti e riusati: «Edit», «Done», «Remove», «Move up», «Move
down», «Restore defaults».

## Come si fa (deciso dall'agente su delega dell'utente)

- **Un file sul telefono** `preflight-check.json` (`storage/keptList`):
  le voci (ognuna con un `id`; le voci di partenza col loro testo da
  tradurre, così cambiano con la lingua del telefono finché il pilota non
  le riscrive; quelle scritte dal pilota restano come le ha scritte), le
  spunte (`id`) e il giorno delle spunte (`YYYY-MM-DD` del telefono). Un
  file rotto o assente vale «la lista di partenza, nulla spuntato».
- **L'azzeramento al volo**: in `useStartLiveAtStart`, che vede già la
  fine del conto alla rovescia, una chiamata in più che toglie le spunte
  (con o senza «Share live at start»): nessuna modifica a
  `FreeRunScreen.tsx`. **Al giorno nuovo**: le spunte con un giorno
  diverso da oggi si leggono vuote.
- **La scheda sempre lì**: con l'interruttore acceso «Ready to fly» c'è
  anche senza GPS e senza account, perché la lista serve comunque
  (`FlightPage.tsx`, la condizione `ready`; `ReadyToFly.tsx`, il ritorno
  anticipato).
- **Dietro l'interruttore** `PREFLIGHT_ON = false` in un file nuovo
  (`air/preflightSwitch.ts`); spento: niente riga, niente file, app uguale
  a prima.

## Le parti (PR piccole, una alla volta, ognuna «#NNNN pronta <sha>»)

- **A — la lista e la riga**: `air/preflight.ts` (il file, le voci di
  partenza, spunta e azzeramento, il conto «2/6»), `air/preflightSwitch.ts`,
  `air/PreflightRow.tsx` (la riga), `air/PreflightSheet.tsx` (il foglio con
  le spunte); in `ReadyToFly.tsx` un import e un blocco dietro
  l'interruttore; in `FlightPage.tsx` la condizione `ready`; in
  `liveAtStart.ts` la chiamata d'azzeramento; testi 1–8 al turno i18n
  del Coordinatore; test deterministici.
- **B — modificare la lista**: aggiungere, togliere, spostare, rinominare,
  «Restore defaults» in `air/PreflightSheet.tsx` e `air/preflight.ts`;
  testi 9–10 al turno i18n; foto dal simulatore al turno del Coordinatore, poi
  all'utente.
- **C — l'accensione**: `PREFLIGHT_ON = true` col sì dell'utente; l'OTA col
  sì dell'utente dato al Coordinatore.

## File toccati

Parte 0 (`docs/TASK-628-part-0`): `docs/tasks/TASK-628.md` (nuovo),
`docs/STATUS.md` (la voce di 628), `docs/INDEX.md` (una riga),
`docs/DECISIONS.md` (la precisazione di ADR-0388 e la sua riga).

Codice (lista mandata al Coordinatore prima del codice):

- nuovi: `apps/mobile/src/air/preflight.ts`, `preflight.test.ts`,
  `preflightSwitch.ts`, `PreflightRow.tsx`, `PreflightSheet.tsx`,
  `PreflightSheet.test.tsx`, `ReadyToFly.preflight.test.tsx`;
- modificati: `apps/mobile/src/air/ReadyToFly.tsx` (un import e un
  blocco), `apps/mobile/src/air/FlightPage.tsx` (la condizione `ready`),
  `apps/mobile/src/air/liveAtStart.ts` (una chiamata);
  `apps/mobile/src/i18n/it.ts`, `de.ts`, `fr.ts`, `es.ts` (un blocco
  «TASK-628» in fondo, al turno del Coordinatore);
- correzioni dopo le foto (#2399, #2405): `air/PreflightSheet.tsx` e il
  suo test; `apps/mobile/src/sportmode/FlightToday.tsx` (una prop,
  `keyboardShouldPersistTaps="handled"`, col via del Coordinatore) e
  `FlightToday.test.tsx`;
- solo letti e importati, **non modificati**: `storage/keptList.ts`,
  `ui/SheetModal.tsx`, `ui/HeroCard.tsx`, `navigation/runControl`,
  `screens/FreeRunScreen.tsx`.

## Test

- `preflight.test.ts`: la lista di partenza senza file; spunta e conto
  «2/6»; le spunte di ieri si leggono vuote (giorno fissato nel test, `TZ`
  fisso); l'azzeramento toglie le spunte e lascia le voci; un file rotto
  vale la lista di partenza; (B) aggiungi, togli, sposta, rinomina, al
  più 12, «Restore defaults».
- `PreflightSheet.test.tsx`: tocco su una voce la spunta e la toglie; la
  riga sotto c'è; (B) i comandi di modifica.
- `ReadyToFly.preflight.test.tsx`: interruttore spento, «Ready to fly»
  uguale a prima; acceso, la riga «Pre-flight check · 0/6» e la scheda
  anche senza GPS e senza account; la fine del conto alla rovescia di un
  volo toglie le spunte (`useStartLiveAtStart` con `runControl` finto).

## Criteri di accettazione

- [x] Con l'interruttore spento l'app è uguale a prima.
- [x] In «Ready to fly» la riga col conto; il foglio con la lista da
      spuntare.
- [x] Le spunte si tolgono a ogni volo e a ogni giorno nuovo; le voci
      restano.
- [x] Nessun avviso, nessun blocco, nessun suono; nessuna frase di
      consiglio; la riga «la tua lista» sotto.
- [x] Tutto sul telefono: nessuna richiesta al server, nessuna dipendenza
      nuova.
- [x] Testi approvati dall'utente nelle cinque lingue.

## Fuori scope

- Un controllo fatto da MuW (sensori, foto dell'attrezzatura) o un «puoi
  decollare».
- Un avviso o un blocco al decollo se la lista non è finita.
- La lista sul libretto, nel volo o nel post (si può chiedere dopo).
- Le scadenze dell'attrezzatura (TASK-494, congelato).
- La lista per altri sport; Apple Watch.

## Esito

Fatto il 2026-12-22. A #2390 (la lista, la riga, il foglio, azzeramento a
ogni volo e giorno), B #2394 (aggiungi, togli, sposta, rinomina, «Restore
defaults», al più 12); dopo le foto dal simulatore due correzioni: #2399
(voci lunghe su più righe, primo tocco che arriva anche con la tastiera
aperta in «Flight today») e #2405 (la lista in modifica scorre e il campo
«New item» resta sopra la tastiera); C #2409 `PREFLIGHT_ON = true` col sì
dell'utente («Sì, preparala»). Uscito con l'OTA 48 in produzione (commit
4b9d1bf3, iOS 12c26f7c, Android c6074f15, 2026-12-21 22:06Z), col sì
dell'utente dato al Coordinatore.

**Prova sul telefono (2026-12-22)** — l'utente, sull'iPhone con l'OTA 48:
la riga «Pre-flight check» in fondo a «Ready to fly», la lista con le sei
voci, le spunte e il conto sulla riga, la modifica (aggiungi, sposta,
rinomina, togli, col campo sopra la tastiera) e «Restore defaults».
Risposta: «Sì, tutto ok». Non provato da fermo: le spunte che si azzerano
alla fine del conto alla rovescia di un volo vero e al giorno nuovo
(coperte dai test). Nessun lavoro rimasto.
