# TASK-688 — Uscite in canoa e paddle più belle

**Stato**: Parte 0 chiusa il 2026-12-25 (ordine, scelte, bozzetto e testi
della parte A approvati); A aspetta il turno del Coordinatore
**Fase**: 0 documenti · A «Torna a riva» · B foto sulla mappa · C «I miei
laghi» e giro del lago · D vento in canoa · E mappa e replay a tema acqua
**Branch**: documenti su `docs/TASK-688-part-0` · ADR-0498 · il codice
parte dopo TASK-687, al via del Coordinatore
**Migrazione, server, motore, nativo, privacy** (parte A): nessuno

## Obiettivo

Rendere più belle le uscite con `paddling`, in cinque parti separate. Ogni
parte ha le sue scelte, il suo bozzetto e i suoi testi: **solo quelli di A
sono chiusi**; B–E si aprono con l'utente quando arriva il loro turno.

## Da dove viene

Sei idee presentate con i segnaposti (TASK-687, «Dopo questo»). L'utente,
2026-12-23: «bellissime idee».

## Deciso dall'utente (non si richiede)

| # | Domanda | Risposta |
|---|---|---|
| Q1 | L'ordine | A «Torna a riva», B foto, C laghi e giro del lago, D vento, E grafica acqua dopo TASK-666: «Sì, quest'ordine» |
| Q2 | Dove si vede la partenza seguendo una forma | Una terza targhetta sotto la svolta, sempre visibile, con freccia e distanza. Nell'uscita libera resta il riquadro di oggi |
| Q3 | La parola | «Partenza», non «riva»: il telefono sa dove è iniziata la registrazione, non dov'è la riva |
| Q4 | Il bozzetto | Sì a tutte e quattro le schermate, tocco compreso: https://claude.ai/artifact/NxMnPPsRftXTjoZB7ZR6s4 (sorgenti in `out/TASK-688/canvas/` del checkout principale) |
| Q5 | I testi | «Sì, approvo» (sotto) |

Vincoli per tutte le parti: niente promesse di sicurezza («puoi uscire», «è
sicuro»); la posizione di una foto non esce nel post senza volerlo; il
motore non si tocca; tutto regge senza rete; il badge del giro del lago solo
se la percentuale è onesta.

## Cosa c'è già (letto su `origin/main` 07ebf71f e 90788275)

- **A, partenza**: `toStart`, `headingDeg`, `relativeDeg`, `AT_START_M`
  (30 m) in `navigation/runStats.ts`. `StartPointer`
  (`screens/FreeRunScreen.tsx`, non esportato) mostra già freccia, distanza
  e «in linea retta» nell'uscita **libera**, sulla mappa e in «Data».
  Seguendo una forma, `NavigationBanner` (`screens/NavigateScreen.tsx`) ha
  svolta, «% drawn» e direzione, ma **non** la partenza; il `track` c'è.
- **B, foto**: si scelgono dopo l'uscita (`social/composer/pickPhotos.ts`),
  ridotte e senza EXIF: **oggi nessuna foto ha un punto**. `TrackPhoto`
  disegna la traccia sopra una foto, non la foto sulla mappa.
- **C, laghi**: `paddle/lakes.json` ha 760 punti di riva e 212 nomi diversi
  (nome, punto, distanza dell'esempio), `beaches.json` 67: **nessun
  contorno**. Bastano a proporre un nome vicino, non a calcolare la riva
  costeggiata. I contorni nascono dagli estratti OpenStreetMap di
  `lake_catalog.py`. Modello della lista: «My takeoffs» (TASK-639).
- **D, vento**: `water/surfaceWind.ts` tiene sul telefono il vento a 10 m
  per 5 luoghi, valido 3 ore; lo usano `WaterToday` e gli spot dei quattro
  sport d'acqua. `isWaterSport` **non** comprende `paddling`.
- **E, replay e video**: stili del video in `share/videoStyle.ts` (2D,
  notte, giorno, 3D), nessuno per l'acqua.

## Parte A — «Torna a riva» (spenta, `PADDLE_START_ON = false`)

1. Seguendo una forma con `paddling`, sotto la svolta una targhetta
   «Start», freccia e distanza dalla partenza.
2. La freccia è come nell'uscita libera: in su è davanti a chi pagaia;
   prima di avere una direzione, in su è il nord. VoiceOver legge distanza
   e punto cardinale.
3. Un tocco cambia il riquadro della svolta in quello grande della partenza
   («Your start, in a straight line»); «Show the turn» lo rimette. Voce e
   vibrazione delle svolte continuano. L'area da toccare è almeno
   `MIN_TAP_SIZE`, anche se la targhetta è più bassa.
4. A meno di `AT_START_M` la targhetta dice «You are at your start» e non
   si tocca; se il riquadro grande è aperto, dice la stessa cosa.
5. Uguale nella pagina «Data», dove oggi c'è solo la svolta.
6. `StartPointer` si sposta in un file suo, così le due schermate usano lo
   stesso codice.

Scelte dell'agente su delega:
- la partenza è il primo punto della traccia, come nell'uscita libera, non
  l'inizio della forma;
- fuori percorso la targhetta resta e il riquadro grande si può aprire; se
  si esce dal percorso mentre è aperto, torna da solo l'avviso «Off the
  route», che ha la precedenza;
- a forma finita la targhetta sparisce: resta «You have arrived.»;
- le targhette vanno a capo quando non entrano (lingue lunghe, testo
  grande);
- nessuna linea sulla mappa verso la partenza: passerebbe sopra la terra e
  sembrerebbe una rotta.

### Testi nuovi (approvati dall'utente il 2026-12-25)

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| T1 | Start | Partenza | Start | Départ | Salida |
| T2 | Show the turn | Mostra la svolta | Abbiegung anzeigen | Afficher le virage | Mostrar el giro |
| T3 (VoiceOver) | Shows the way to your start | Mostra la direzione della partenza | Zeigt die Richtung zu deinem Start | Affiche la direction de ton départ | Muestra la dirección de tu salida |

T1 vuole una chiave col contesto (`Start point@@…`): «Start» da solo è già
il verbo («Parti»). Riusati: «You are at your start», «Your start, in a
straight line», «Your start: {distance} in a straight line, to the
{direction}», «Heading {direction}».

### Criteri di accettazione (A)

- [ ] Con `paddling` e una forma, la targhetta si vede per tutta l'uscita,
      anche fuori percorso, e segue ogni nuova posizione.
- [ ] Distanza e freccia sono uguali a quelle dell'uscita libera a parità
      di traccia, in km e in miglia.
- [ ] Il tocco apre il riquadro grande, «Show the turn» lo chiude; uscendo
      dal percorso torna «Off the route».
- [ ] A meno di 30 m si legge «You are at your start».
- [ ] Funziona in modalità aereo: nessuna richiesta di rete nuova.
- [ ] L'uscita libera è identica a prima; con gli altri sport, o con
      l'interruttore spento, `NavigationBanner` è identico a prima.
- [ ] Nessun file del motore nel diff.
- [ ] Foto nel simulatore → sì dell'utente → accensione.

### File toccati (A)

Previsti; da ricontrollare su `main` prima di partire.

```
apps/mobile/src/navigation/StartPointer.tsx     (nuovo, col suo test)
apps/mobile/src/navigation/paddleStartOn.ts     (nuovo, l'interruttore)
apps/mobile/src/screens/FreeRunScreen.tsx       (importa StartPointer)
apps/mobile/src/screens/NavigateScreen.tsx      (e il suo test)
apps/mobile/src/navigation/LiveRunViews.tsx     (lo sport al banner)
apps/mobile/App.tsx                             (lo sport al banner)
apps/mobile/src/i18n/{de,es,fr,it}.ts           (al turno dei testi)
docs/tasks/TASK-688.md, docs/UI.md
```

`LiveRunViews.tsx`, `App.tsx` e i18n sono anche di TASK-687: A parte dopo.

## Le parti dopo: cosa chiedere quando arriva il turno

- **B — Foto sulla mappa.** Serve un punto preso allo scatto, perché oggi
  l'EXIF si toglie. Da chiedere: scatto dentro l'app o foto scelte dopo e
  messe all'ora giusta; dove restano le foto. Partenza proposta: punti solo
  sul telefono, mai nel post se l'utente non lo chiede.
- **C — «I miei laghi» e giro del lago.** Prima una misura: contorni dei
  laghi, peso nell'app o scaricati una volta, prova su Caldonazzo e Levico.
  Da decidere quanto vicino alla riva conta e cosa fare di rive private e
  canneti. Senza una percentuale onesta: elenco sì, badge no.
- **D — Vento in canoa.** Riusa `surfaceWind.ts` senza mettere `paddling`
  in `isWaterSport`. La freccia del ritorno confronta il vento previsto con
  la direzione della partenza: un fatto con la sua ora, mai un consiglio.
  Senza rete vale il vento già sul telefono, con la sua ora.
- **E — Mappa e replay a tema acqua.** Dopo TASK-666.

## Fuori scope

- I segnaposti (TASK-687), gli altri sport, l'Apple Watch.
- La riva più vicina: chiede i contorni di C, e non dice se si può
  sbarcare.

## Esito

*(a fine task)*
