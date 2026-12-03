# TASK-526 — Una modalità per ogni sport senza «Disegna»

**Stato**: In corso · parte 0 chiusa il 2026-11-29; **parte A fatta il
2026-12-02** (A1 #1760, A2 #1767, A3 #1828, accensione #1841: la modalità
«Uscite» è accesa in `main`); B dopo TASK-466 E, C dopo TASK-479 F
**Fase**: 5 · **Filone**: Allenamento (tocca anche Parapendio)
**Branch**: parte 0 `docs/TASK-526-part-0`; poi una PR per parte
**ADR**: ADR-0421 · numero del task e dell'ADR dal Coordinatore (fork 3)
il 2026-11-28
**Dipende da**: TASK-490 (la modalità Allenamento della palestra,
ADR-0398: il modello), TASK-429 (la modalità sci, ADR-0357), TASK-520 (la
home dello stretching, ADR-0415)
**Si incrocia con**: TASK-466 E (`apps/mobile/src/stretch/**`, non
iniziata: le sue liste di file passano dal Coordinatore), TASK-479 F (il
parapendio dopo il volo: F3 «Flight analysis» in corso, F4 Feed dopo),
TASK-523 (il restyle: C1 Settings è il prossimo), TASK-510 (le icone),
`App.tsx` e i gusci `trainingmode/` e `skimode/` (i turni di `App.tsx` li
dà il Coordinatore)

## Obiettivo

L'utente il 2026-11-28: «La schermata dello stretching deve essere rivista
prendendo spunto da quella della palestra, deve essere personalizzata;
fai lo stesso anche per tutti gli altri sport nei quali non si usa la
modalità disegno, però Explore tienilo e la Home anche».

Come la palestra (ADR-0398) e lo sci (ADR-0357), ogni sport che non
disegna percorsi diventa, scelto nel pannello degli sport, un'app sua con
la sua barra in basso; scegliendo un altro sport torna l'app di sempre.

Sport senza «Disegna» in `main` (9e084617, nessun `drawKm` nel profilo):
**Stretching**, **Sci di fondo** (`xc_ski`), **Scialpinismo** (`skimo`),
**Parapendio**, **Alpinismo**. Sci e Palestra hanno già la loro modalità
e restano come sono.

## Le scelte dell'utente

1. **La barra** (2026-11-28, «Sì, così»): **Home · Oggi · [pagina dello
   sport] · Explore · Profilo**; Messaggi dal pulsante in alto, come in
   Palestra e Sci. A differenza di Palestra e Sci, Explore resta e Home
   (il Feed) resta per prima. Le pagine dello sport proposte:
   Stretching «Routine», Parapendio «Decolli», Fondo / Scialpinismo /
   Alpinismo «Uscite».
2. **Stretching, Oggi e Routine** (2026-11-29, «Oggi = adesso»): come la
   Palestra, «Oggi» è quello che si fa adesso: la settimana, la routine
   consigliata con «Inizia», le mie routine (TASK-466 E), l'ultima
   sessione. «Routine» è tutto il resto: le categorie Corpo (12), Momenti
   (7), Sport (14, Prima/Dopo) della home di TASK-520.
3. **Parapendio, Oggi e Decolli** (2026-11-29, «Decolli = mappa»): «Oggi»
   ha «Registra il volo», «Pronto al volo», l'ultimo volo, i voli del mese
   e i migliori voli (quello che oggi è `FlightPage` sotto il pulsante);
   «Decolli» è la mappa dei decolli col vento a pagina intera (TASK-493),
   un tocco apre la scheda del decollo.
4. **Fondo, Scialpinismo, Alpinismo** (2026-11-29, «Stessa struttura»):
   una struttura comune con i numeri di ogni sport. «Oggi»: «Registra»,
   l'ultima uscita, la settimana. «Uscite»: i totali della stagione, il
   calendario del mese, le migliori, lo storico; km e passo per il fondo,
   dislivello e quota massima per scialpinismo e alpinismo.

## Parte 0 — senza codice (una domanda per volta all'utente)

- [x] La barra — scelta 1.
- [x] Cosa mostra «Oggi» e la pagina dello sport nello Stretching (la home
      di TASK-520 divisa tra le due) — scelta 2.
- [x] Cosa mostrano «Oggi» e «Decolli» nel Parapendio — scelta 3.
- [x] Cosa mostrano «Oggi» e «Uscite» in Fondo, Scialpinismo, Alpinismo
      (una pagina comune o una per sport) — scelta 4.
- [x] Bozza delle schermate (canvas) — **approvata dall'utente il
      2026-11-29 («Sì, approvo»)** — bozza:
      https://claude.ai/artifact/PHJxEQKc72CFBXqxvCsu37 (sorgenti in
      `out/TASK-526/canvas/` nel checkout principale).
- [x] Testi in inglese dei tab e delle pagine — Allegato A, **approvati
      dall'utente il 2026-11-29 («Sì, approvo»)**.
- [x] Ordine delle parti e lista dei file al Coordinatore (2026-11-29).

## Allegato A — testi nuovi in inglese (approvati 2026-11-29)

I tab non hanno testo (scelta di TASK-490 E): il nome serve al lettore di
schermo e al titolo della pagina. Già nell'app e riusati: «Today»,
«Takeoffs», «This week», «Your flights», «Your best flights», «Ready to
fly», «Record your flight»; «My routines» arriva con TASK-466 E. La pagina
«Takeoffs» è la mappa di TASK-493 così com'è (ricerca e filtri suoi).

| Inglese | Italiano | Dove |
|---|---|---|
| Routines | Routine | tab e titolo, Stretching |
| Right now | Adesso | Oggi, Stretching |
| Last session | Ultima sessione | Oggi, Stretching |
| Last flight | Ultimo volo | Oggi, Parapendio |
| Outings | Uscite | tab e titolo, Fondo/Scialpinismo/Alpinismo |
| Record your outing | Registra l'uscita | Oggi |
| Last outing | Ultima uscita | Oggi |
| Season {years} | Stagione {years} | Uscite |
| Your best | I tuoi record | Uscite |
| Most climb | Più dislivello | Uscite |
| Highest top | Quota più alta | Uscite |
| Longest outing | Uscita più lunga | Uscite |
| Farthest | Più lontana | Uscite, Fondo |
| All outings | Tutte le uscite | Uscite |

Tedesco, francese e spagnolo con ogni parte di codice, col sì
dell'utente (come TASK-520).

## Ordine delle parti (proposto al Coordinatore il 2026-11-29)

Ogni sport entra nella sua modalità solo con la parte che disegna le sue
pagine: fino ad allora resta com'è oggi (un elenco in `sportmode/sportMode.ts`).

- **A — il guscio e le «Uscite»** (Fondo, Scialpinismo, Alpinismo): i modi
  nuovi in `trainingmode/trainingMode.ts`, la barra con Explore, le pagine
  «Oggi» e «Uscite». Nessun file occupato noto oltre ad `App.tsx` (turno
  dal Coordinatore). Si può fare subito.
- **B — Stretching**: dopo TASK-466 E, perché divide
  `stretch/StretchHome.tsx` in «Oggi» e «Routine» e ospita «My routines».
- **C — Parapendio**: dopo TASK-479 F (F3 «Flight analysis», F4 Feed),
  perché tocca `air/FlightPage.tsx` («Last flight», il pulsante dei decolli
  che lascia il posto al tab).
- Le icone dei tab nuovi seguono le linee di TASK-510; se 510 cambia le
  icone dei tab prima, A si adegua.

## Parte A — fatta il 2026-12-02

- **A1 (server)**: `GET /me/sport-outings`, PR #1760, in `main` il
  2026-12-01; al server con un passo del Coordinatore (sì dell'utente).
- **A2 (app)**, PR #1767, in `main` il 2026-12-02: il client
  (`api/sportOutings.ts`), «Oggi» (`OutingsToday`) e «Uscite»
  (`OutingsPage`), le icone dei tab (`SportTabIcon`), il modo `"outings"`
  in `trainingMode.ts`, la riga del modo in `SportMenu`, i testi in
  it/de/fr/es. Spento (`OUTINGS_ON = false` in `sportmode/outingsOn.ts`).
- **A3 (`App.tsx`)**, PR #1828, in `main` il 2026-12-02 al turno del
  Coordinatore: lo schermo `"outings"`, le pagine «Oggi» e «Uscite» fra
  quelle dei modi, `"outings"` in `BarPage`; ancora spento. Test nuovo
  `sportmode/outingsModeShell.test.tsx` (l'app vera col modo acceso).
- **Accensione**, PR #1841, in `main` il 2026-12-02: `OUTINGS_ON = true`,
  una riga, separata da A3 per poterla spegnere da sola (scelta del
  Coordinatore). Foto dal simulatore approvate dall'utente il 2026-12-02
  («Sì, approvo»), in `out/TASK-526/shots-on/` nel checkout principale:
  scialpinismo «Oggi» e «Uscite», il pannello degli sport con «Modalità
  uscite», la Corsa con la barra di sempre, lo sci di fondo con km e
  passo.
- **Testi** (2026-12-01, «Sì, approvo»): i quattro nuovi «Outings mode» /
  «Modalità uscite», «Turns MuW into your outings app» / «Trasforma MuW
  nella tua app per le uscite», «{count} outing(s)» / «{count}
  uscita/uscite»; tedesco «Touren», francese «Sorties», spagnolo
  «Salidas» per tutti i testi di A. «Farthest» esisteva già («Distanza
  massima»): la chiave nuova è «Farthest@@outing» = «Più lontana».
  «Routines», «Right now», «Last session», «Last flight» entrano con B e C
  (il test delle traduzioni rifiuta i testi non mostrati).
- **Scelte dell'agente su delega dell'utente** (in ADR-0421, aggiunta A): l'icona di «Uscite» è il
  calendario di «Giornate» dello sci, quella di «Oggi» il segno dello
  sport (TASK-510); «Oggi» chiede l'ultimo anno fino a domani (l'API
  conta i giorni in UTC), «Uscite» la stagione; `BarPage` resta senza
  `"outings"` (tipo `ModeBarPage`) finché `App.tsx` non ha lo schermo,
  e `barPagesOf` dà la barra dell'app per il modo spento; tolti con A3.
- **Foto dal simulatore** (2026-12-01, dati di prova da un'API locale):
  approvate dall'utente («Sì, approvo»), in `out/TASK-526/shots/` nel
  checkout principale. Con le foto anche «Top» (`Top@@outing`: «Quota
  max», «Max. Höhe», «Alt. max», «Cota máx.») al posto di «Max altitude»,
  che nel riquadro di «Ultima uscita» veniva tagliato.
- **Resta**: l'OTA (del Coordinatore) e la prova dell'utente sul
  telefono. `screens/ChooseScreen.tsx`, nella lista, non è servito:
  «Oggi» è una pagina sua.

## File toccati

**A** (lista al Coordinatore prima del codice):

```
apps/mobile/src/api/sportOutings.ts                   (nuovo)
apps/mobile/src/api/sportOutings.test.ts              (nuovo)
apps/mobile/src/sportmode/sportMode.ts                (nuovo)
apps/mobile/src/sportmode/sportMode.test.ts           (nuovo)
apps/mobile/src/sportmode/SportTabIcon.tsx            (nuovo)
apps/mobile/src/sportmode/SportTabIcon.test.tsx       (nuovo)
apps/mobile/src/sportmode/OutingsToday.tsx            (nuovo)
apps/mobile/src/sportmode/OutingsToday.test.tsx       (nuovo)
apps/mobile/src/sportmode/OutingsPage.tsx             (nuovo)
apps/mobile/src/sportmode/OutingsPage.test.tsx        (nuovo)
apps/mobile/src/sportmode/outingStats.ts              (nuovo)
apps/mobile/src/sportmode/outingStats.test.ts         (nuovo)
apps/mobile/src/sportmode/outingText.ts               (nuovo)
apps/mobile/src/sportmode/outingsOn.ts                (nuovo)
apps/mobile/src/sportmode/useSportOutings.ts          (nuovo)
apps/mobile/src/sportmode/testing.tsx                 (nuovo, per i test)
apps/mobile/src/settings/SportMenuOutings.test.tsx    (nuovo)
apps/mobile/src/sportmode/outingsModeShell.test.tsx   (nuovo, A3)
apps/mobile/src/trainingmode/trainingMode.ts
apps/mobile/src/trainingmode/trainingMode.test.ts
apps/mobile/src/settings/SportMenu.tsx                (l'accessibilityHint del modo)
apps/mobile/src/screens/ChooseScreen.tsx              («Oggi» sotto «Record»)
apps/mobile/App.tsx                                   (le pagine nuove, al suo turno)
apps/mobile/src/i18n/it.ts, de.ts, fr.ts, es.ts
```

**B**: `stretch/StretchHome.tsx`, `stretch/StretchRoutinesPage.tsx`
(nuovo, con test), `sportmode/sportMode.ts`, `App.tsx`, i18n.

**C**: `air/FlightPage.tsx`, `sportmode/TakeoffsTabPage.tsx` (nuovo, la
mappa di `takeoffs/TakeoffsMap.tsx` a pagina intera), `sportmode/sportMode.ts`,
`App.tsx`, i18n.

Parte 0: `docs/tasks/TASK-526.md`, `docs/STATUS.md`, `docs/DECISIONS.md`
(ADR-0421), `docs/INDEX.md`.

## Fuori scope

- Cambiare le modalità Sci e Palestra.
- Dare «Disegna» a uno di questi sport.
- Nuove misure o nuovi dati sul server (migrazione libera: 0092, se mai
  servisse, col sì del Coordinatore).

## Esito

*(a fine task)*
