# TASK-687 — Segnaposti in canoa e paddle

**Stato**: Parte 0 aperta (2026-12-23): proposta approvata, mancano bozzetto e testi
**Fase**: 0 documenti · A segnaposti nell'uscita (solo JS, spenta) · B tocco lungo, tipo e nota · C foto, sì dell'utente, accensione
**Branch**: documenti su `docs/TASK-687-part-0` · ADR-0497 · numeri dal
Coordinatore (fork 7) · il codice parte quando lo dice il Coordinatore
(dopo i cinque sport e la build 1.3.0)

## Obiettivo

Durante un'uscita in canoa o paddle si lascia un segnaposto sulla mappa con
un tocco, e lo si ritrova nelle uscite successive, anche senza rete.

## Da dove viene

Richiesta dell'utente (2026-12-23): «mentre faccio paddle e canoa sulla
mappa dai la possibilità di lasciare dei segnaposti». Proposta fatta in
chat e approvata lo stesso giorno: «Sì, preparalo».

## Deciso dall'utente (non si richiede)

| # | Scelta |
|---|---|
| D1 | Bottone grande «Mark» durante l'uscita: un tocco, il segnaposto resta dove sei. Per mani bagnate e telefono nella custodia |
| D2 | Tenere premuto sulla mappa lo mette in un altro punto |
| D3 | Sei tipi con icona: spiaggetta, bel posto, bagno, sosta, pericolo, altro. Tipo e nota si possono aggiungere anche dopo, a riva |
| D4 | Toccandolo: quanto dista e in che direzione, in linea d'aria |
| D5 | Restano sulla mappa nelle uscite successive e funzionano senza rete |
| D6 | Privati, solo sul telefono. La condivisione, semmai, dopo |
| D7 | Sia seguendo una forma sia registrando un'uscita libera |

Dal Coordinatore, coerente con D6: non entrano nel post né nel GPX se
l'utente non lo chiede.

## Cosa c'è oggi (letto su `origin/main` 197d35a7, 2026-12-22)

- **Solo il parapendio ha segnaposti** (TASK-479 D5, ADR-0388):
  `air/manualWaypoints.ts` (file sul telefono, al più 50, il più vecchio
  esce), `air/MapPointSheet.tsx` (foglio a tre bottoni), il tocco lungo in
  `air/flightMapPage.ts`. La mappa di volo è una pagina sua: il codice del
  tocco lungo si copia nella mappa comune, non si importa.
- **La mappa dell'uscita** è `navigation/LiveRunViews.tsx` (`LiveRunMap`)
  sopra `map/MapView.tsx`: una WebView con MapLibre. L'app le parla con i
  messaggi di `map/messages.ts` (`ToPage`), la pagina è `map/mapPage.ts`.
  Il doppio tocco è già preso (`setDoubleTap`); il tocco lungo no.
- **I due modi dell'uscita**: forma seguita (`LiveNavigationCard`) e libera
  (`LiveFreeRunCard`, `screens/FreeRunScreen.tsx`), messi in `App.tsx`.
  In canoa la registrazione libera usa la scheda comune (`RunCard`):
  `isWaterSport` è solo vela, windsurf, kitesurf e surf.
- **Distanza e direzione** ci sono: `metresBetween` (`map/coordinates.ts`),
  `bearingDeg` e `compassPoint` (`navigation/runStats.ts`).
- **I file sul telefono**: `storage/keptList.ts` per la lista,
  `storage/ownedKept.ts` e `account/phoneOwners*` per i file di un account.

## Cosa fare

**Parte 0** (documenti): bozzetto delle schermate (bottone nell'uscita,
foglio del segnaposto, segnaposti sulla mappa) → sì dell'utente; poi i
testi nelle cinque lingue, scritti in chiaro in chat → sì dell'utente.

**A — segnare e rivedere** (spenta, `WATER_MARKS_ON = false`)
1. `watermarks/marks.ts`: tipo `Mark` (id, punto `(lat, lon)`, tipo, nota,
   istante), aggiungi / cambia / togli, funzioni pure.
2. `watermarks/marksStore.ts`: la lista sul telefono, per account.
3. `watermarks/MarkButton.tsx`: il bottone, solo con `paddling` e uscita in
   corso. Senza una posizione buona non salva e lo dice. Dopo il tocco,
   una conferma breve con «annulla».
4. Messaggio `showMarks` in `map/messages.ts`, livello in `map/mapPage.ts`,
   proprietà `marks` in `MapView`, passata da `LiveRunMap`.

**B — tipo, nota, tocco lungo**
1. Tocco lungo nella pagina della mappa (un dito, annullato da movimento o
   secondo dito), acceso solo con `paddling`.
2. `watermarks/MarkSheet.tsx`: tipo, nota, distanza e direzione, elimina.
   A uscita finita lo stesso foglio si apre dalla mappa della fine.

**C** — foto nel simulatore (turno del Coordinatore) → sì dell'utente →
accensione.

## Da chiedere all'utente (una alla volta, con una proposta)

| # | Domanda | Proposta | Risposta |
|---|---|---|---|
| Q1 | Il bozzetto | Bottone sopra la scheda dei numeri, a destra; foglio dal basso | — |
| Q2 | I testi nelle cinque lingue | Dopo il bozzetto | — |

## Criteri di accettazione

- [ ] Con `paddling`, un tocco salva un segnaposto alla posizione attuale,
      sia con una forma sia in un'uscita libera.
- [ ] Tutto funziona in modalità aereo, salvo le tessere della mappa.
- [ ] Chiusa e riaperta l'app, i segnaposti ci sono ancora.
- [ ] Il tocco lungo salva nel punto premuto; spostare o ingrandire la
      mappa non ne crea.
- [ ] Tipo e nota si cambiano durante e dopo l'uscita; si può eliminare.
- [ ] Il foglio dice distanza (km o miglia) e direzione in linea d'aria.
- [ ] Nessun segnaposto nelle richieste al server, nel post, nel GPX.
- [ ] I segnaposti di un account non si vedono con un altro.
- [ ] Con gli altri sport, o con l'interruttore spento, mappa e schermate
      sono come prima.

## File toccati

Previsti; da ricontrollare su `main` prima di partire.

```
apps/mobile/src/watermarks/            (nuova, coi suoi test)
apps/mobile/src/navigation/LiveRunViews.tsx
apps/mobile/src/map/MapView.tsx
apps/mobile/src/map/messages.ts
apps/mobile/src/map/mapPage.ts
apps/mobile/App.tsx                    (bottone e foglio, poche righe)
apps/mobile/src/account/               (il file per account, un test)
apps/mobile/src/i18n/{de,es,fr,it}.ts  (al turno dei testi)
docs/tasks/TASK-687.md, docs/UI.md
```

## Fuori scope

- **Le sei idee per l'acqua** presentate con la proposta: foto sulla mappa,
  vento in canoa, «Torna a riva», «I miei laghi», giro del lago, mappa e
  replay a tema. Restano da parte: l'utente non le ha ancora scelte.
- Gli altri sport, d'acqua e di terra; l'Apple Watch.
- Condivisione dei segnaposti, server, copia fra telefoni.
- Avvisi quando ci si avvicina a un «pericolo»: il segno è un promemoria
  dell'utente, MuW non promette sicurezza.
- I segnaposti del parapendio, che restano come sono.

## Esito

*(a fine task)*
