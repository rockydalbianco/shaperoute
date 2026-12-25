# TASK-700 — partite e registrazioni che si perdono

**Stato**: In lavorazione — PR 1 aperta; poi PR 2, PR 3, PR 4
**Fase**: 5 · **ADR**: ADR-0509 · numeri dal Coordinatore il 2026-12-25

## Obiettivo

Correggere tre perdite di dati già sui telefoni, trovate nella rilettura del
codice del 2026-12-25 (`out/scan-2026-12-25-codice/PROPOSTE.md`, voci 1, 2
e 3). Richiesta dell'utente: «sì, avvia TASK-700»; il 2026-12-25 anche
«includi anche il caso del GPS dopo 5 minuti» (PR 4).

## Le parti

- **PR 1 — la partita non torna a 0–0** (`fix/TASK-700-match-survives-keep-running`).
  La scheda della partita decide al primo disegno, quando la registrazione
  non è ancora ripartita e la traccia è vuota: con la regola dei 5 minuti non
  riconosceva la partita e ne scriveva una nuova sopra. Ora, con la traccia
  vuota, guarda la traccia che il registratore riprenderà dal file
  (`match/runSpan.ts`). Una sola decisione, `wouldResume` in
  `navigation/trackStore.ts`, usata da `startRun` e dai quattro ganci
  (calcio e calcetto, basket, tennis e padel, golf).
- **PR 2 — «Keep running» dopo più di 30 minuti**: il pulsante riprende
  sempre quella registrazione, la sosta come pausa; un nuovo «Start» resta
  com'è. Il permesso vale una volta sola e si toglie anche se la partenza
  fallisce.
- **PR 3 — «Stop» senza GPS**: la partita di questa registrazione va nelle
  partite al chiuso, chiusa, e si apre la loro fine (Save, Discard). Con una
  partita al chiuso già in corso non si cancella niente.
- **PR 4 — primo punto GPS dopo più di 5 minuti** (palazzetto): campo
  facoltativo nelle forme salvate; i file di oggi devono aprirsi. Lista dei
  file al Coordinatore prima di scrivere.

## Golf

Il golf è nella PR 1 ma non nella PR 3: non ha una fine al chiuso. **Va
chiuso prima di accendere il golf per tutti (#2510)**: oggi «Stop» senza GPS
lascia il giro nel file, senza salvarlo né dirlo.

## Scelte tecniche (decise dall'agente su delega dell'utente)

- Nessun campo nuovo nella PR 1: la partita si lega alla registrazione con
  le ore dei punti, come prima; cambia solo da dove si leggono quando la
  traccia è ancora vuota.

## Esito

—
