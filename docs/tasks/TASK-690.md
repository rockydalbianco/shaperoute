# TASK-690 — «I miei piani» più intuitivo e tasti di vetro in registrazione

**Stato**: In lavorazione — A in `main` dal 2026-12-25 (#2491), accesa solo
nell'app di prova; B dopo #1798, nella 1.3.0, al «tocca a te» del
Coordinatore; C: parte 0 aperta, una domanda in attesa dell'utente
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

- Un interruttore solo per A e B: `glassDockOn()` in `ui/glassDockOn.ts`,
  acceso solo nel canale «preview» (`isPreview()`). Un test prova che con il
  canale «production», e senza canale, tutto è come prima.
- Il vetro dei tasti è `ui/litGlass.ts`, non `buttonGlass`: nella prima foto
  (2026-12-23) `buttonGlass` sulla pagina sembrava nero con un bordo. Qui il
  fondo è `surfaceRaised`, con la luce che scende dall'alto. Senza vetro
  resta il fondo pieno di prima.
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
`ui/GlassDock.test.tsx`, `ui/glassDockOn.ts`, `ui/litGlass.ts`,
`ui/litGlass.test.ts` (in `apps/mobile/src/`).

## Cosa resta di A

1. Prova dell'utente sul telefono, nella prossima app di prova (passi in
   `out/coordinatore/prova-app-prossima.md`). Le foto al simulatore **non
   sono state fatte**: l'aspetto corretto con `litGlass` non è ancora stato
   visto su uno schermo. Da guardare: chiaro e scuro, testo grande, tedesco,
   320 punti, tastiera aperta, «Riduci movimento» e «Riduci trasparenza».
2. L'accensione per tutti è una PR sua, col sì dell'utente.

## Parte C — scelte dell'utente finora

1. **«Sposta»** vale solo per questa settimana (2026-12-23).
2. **«Cambia»**: i due allenamenti si scambiano il giorno, solo per questa
   settimana (2026-12-23).
3. **«Salta»**: domanda aperta. Proposta: l'allenamento esce dalla settimana
   senza recupero, il giorno risulta saltato, il conteggio diventa «1 di 2» e
   si può annullare fino a fine settimana.

Da decidere prima del codice: dove si tengono gli spostamenti. L'app legge
l'allenamento del giorno da `sessionOn` e `todayPlans` (`gym/program.ts`,
`gym/plans.ts`), ma i giorni saltati del calendario li conta il **server** dal
piano: uno spostamento tenuto solo sul telefono risulterebbe comunque saltato.
Probabile API con migrazione, da chiedere al Coordinatore.
