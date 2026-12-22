# TASK-690 — «I miei piani» più intuitivo e tasti di vetro in registrazione

**Stato**: In lavorazione — A nella bozza #2491, spenta; B aspetta il
«tocca a te» del Coordinatore; C da aprire con la parte 0
**Fase**: 5 · **ADR**: ADR-0441 per l'aspetto di A e B; ADR-0499 riservata
alla parte C, solo se serve · numeri dal Coordinatore il 2026-12-23

## Obiettivo

Richiesta dell'utente del 2026-12-23: «rendi la sezione workout plan più
intuibile con più pulsanti […] e migliora anche tutti i tasti dentro la
registrazione dell'attività, falli più di design liquid glass». Bozzetto a
quattro schermate: <https://claude.ai/artifact/SRje3hyWg7JQYKVKGh8Kt9>
(copia in `out/piani-e-registrazione/` del checkout principale). Sulla
direzione: «Sì, vai avanti», partendo dai tasti. Non è un sì ad accensione
o OTA.

## Le parti

- **A — Palestra** (`feat/TASK-690-a-gym-glass-buttons`, #2491). Pannello di
  vetro con «Pause» e «Stop», anello che si riempie attorno a «Stop», tasti
  della serie e del recupero di vetro, «Skip» fra −15 s e +15 s,
  «+ Exercise» accanto a «Same again».
- **B — Corsa**, dopo il taglio nativo (`RunDashboard.tsx` è in #1798): lo
  stesso pannello, le schede, gli interruttori, Tasca e Musica.
- **C — «I miei piani»**: «Start workout» nella scheda del piano, giorni che
  si toccano, Sposta / Cambia / Salta, Modifica / Settimane / Tabella /
  Condividi con l'icona, «Si adatta a com'è andata» dentro Modifica. Prima la
  parte 0: domande all'utente una alla volta, testi in cinque lingue. Attenti
  a TASK-638 («Save as plan») e a `PlanView`.

## Scelte tecniche (decise dall'agente su delega dell'utente)

- Un interruttore solo per A e B: `ui/glassDockOn.ts`, spento.
- Il pannello **occupa il suo spazio** sotto la pagina e non le sta sopra:
  così non copre mai serie o recupero. Sotto il vetro c'è `surface` piena,
  per dove il vetro è solo una velatura o manca.
- `HoldButton` ha una proprietà facoltativa, `docked`: corsa, partite e
  piscina non la passano e restano identiche. Durata e annullamento sono
  quelli di prima; vibrazione non ce n'era e non c'è.
- L'anello è fatto di due mezzi anelli che ruotano, col driver nativo. Con
  «Riduci movimento» sta fermo su quattro gradini.
- Differenza dal bozzetto: la serie non è dentro una scheda, perché a 390
  punti la casella dei kg resterebbe troppo stretta per «102,5».

## File toccati

A: `gym/WorkoutScreen.tsx`, `gym/RestPanel.tsx`, `gym/SetFields.tsx`,
`gym/WorkoutGlass.test.tsx`, `screens/HoldButton.tsx`, `ui/GlassDock.tsx`,
`ui/GlassDock.test.tsx`, `ui/glassDockOn.ts` (in `apps/mobile/src/`).

## Cosa resta di A

1. Foto al turno del simulatore: allenamento, recupero, pausa, «Stop» tenuto
   premuto; aspetto di oggi e nero e giallo (TASK-666), chiaro e scuro, 320
   punti, caratteri grandi, tastiera aperta.
2. Sì dell'utente sulle foto, poi «pronta» al Coordinatore. L'accensione è
   una PR sua, dopo B, col sì dell'utente.
