# TASK-528 — La pagina dati della corsa a riquadri, colorata e personalizzabile

**Stato**: In corso · 0, A e C in `main` il 2026-12-02 (#1774, #1780,
#1788); B scritta nella bozza #1798, «DO NOT MERGE until the native cut»
**Fase**: 5 · **Filone**: fuori dai tre filoni del 2026-11-26, chiesto
direttamente dall'utente (ok del Coordinatore il 2026-12-01)
**Branch**: parte 0 `docs/TASK-528-part-0`; poi una PR per parte
**ADR**: ADR-0424 · numero del task e dell'ADR dal Coordinatore (fork 3)
il 2026-12-01
**Dipende da**: TASK-422 / ADR-0350 (le tre pagine «Compass», «Map»,
«Data»), TASK-469 / ADR-0383 (il vetro), TASK-401 B / ADR-0335 (la Live
Activity)
**Si incrocia con**: TASK-523 (il restyle dell'app), TASK-510 (le icone),
TASK-370 (l'orologio: il battito), TASK-424 (le calorie)

## Obiettivo

L'utente il 2026-12-01: «rendi la parte di registrazione modificabile
dall'utente e rendila più bella di design stile Apple liquid island…
colorata magari con più colori e personalizzabile», poi «anche
dimensioni», e alla fine «facciamo anche una guida».

Alla fine la pagina «Data» della corsa in registrazione è fatta di
riquadri di vetro colorati che l'utente sceglie, ordina e ridimensiona,
con un tema a più colori e un colore per riquadro, salvati per sport;
poi la Live Activity (Dynamic Island e schermata di blocco) prende gli
stessi colori; poi una guida.

## Le scelte dell'utente (parte 0, 2026-12-01)

1. **Cosa e in che ordine** («Prima l'app, poi l'isola»): parte A la
   pagina «Data» nell'app (esce con un OTA); parte B la Live Activity con
   gli stessi colori (nativa: solo con la prossima build per lo store, col
   sì dell'utente); parte C la guida.
2. **Riquadri a scelta** («Riquadri a scelta»): come i widget di iOS: si
   tiene premuto e si entra in modifica; si aggiungono e si tolgono
   riquadri, si trascinano per cambiare l'ordine; salvati **per sport**.
3. **Tre dimensioni** («anche dimensioni»): piccolo (mezza riga), medio
   (riga intera), grande (riga intera e alto, per il numero principale).
4. **Colori** («Temi + colore per riquadro»): 4–5 temi a più colori pronti
   che colorano ogni riquadro in modo diverso; in modifica si cambia anche
   il colore di un solo riquadro. Testo bianco su vetro scuro tinto, perché
   si legga al sole. La bozza vista dall'utente (temi Aurora, Tramonto,
   Oceano, Lime, Mono) gli è piaciuta («gasa bella»).

## Deciso dall'agente su delega dell'utente

- **Senza modifiche la pagina è quella di oggi**: la disposizione di
  partenza di ogni sport è quella che `RunGrid` e `Kilometres` mostrano
  adesso (gli stessi numeri, lo stesso ordine), nel tema Aurora. Chi non
  tocca niente vede la stessa pagina, colorata.
- **I riquadri possibili** sono i numeri che la corsa ha già
  (`useRunNumbers` in `RunPanel.tsx`): Distanza, Tempo, Passo o velocità
  ora, Passo o velocità media, Ultimo km/mi (500 m in canoa, 100 m a
  nuoto), Media /500 m e /100 m, Calorie, Dislivello, Battito
  (dall'orologio, `WatchHeart`), Quanto manca e quanto è disegnato (solo
  lungo un percorso). Nessun numero nuovo: un riquadro che lo sport non ha
  non compare nella lista «Add».
- **Fissi, sotto i riquadri**: i parziali («Splits»), «Auto-pause»,
  «Voice» e la voce, la riga del gioco, «Share live». Non sono numeri da
  riquadro.
- **Salvataggio**: sul telefono, in un file dell'app con `keptList`
  (`storage/keptList.ts`), una disposizione per sport. Non va al server.
- **Colori**: i temi stanno in `theme/tokens.ts` come ogni colore
  dell'app; un test controlla 4,5:1 del testo bianco sul vetro tinto di
  ogni colore, sopra la mappa scura e chiara (come `glass.test.ts`).
- **Vetro**: una faccia scura opaca, il colore al 30 % sul nero
  dell'app (`runTileFaceOf`), con l'orlo del colore e la luce in alto: si
  legge uguale in tono chiaro e scuro. Il vetro vero di 469 non serve, la
  pagina è un `Modal` a tinta piena.
- **Il colore di un riquadro** è quello del tema per il suo tipo
  (`THEME_PLACE` in `tiles.ts`), non per il posto: spostato, lo tiene
  (visto nel simulatore). Le calorie restano rosse (TASK-424 C3); niente
  giallo del marchio.
- **Trascinare** con `PanResponder` di React Native: niente dipendenze
  nuove. In modifica lo scorrimento di lato verso «Map» è spento, per non
  confondere i due gesti; «Done» in alto chiude la modifica.
- **Accessibilità**: in modifica ogni riquadro ha le azioni di VoiceOver
  «Move up», «Move down», «Size», «Color», «Remove»: si fa tutto anche
  senza trascinare. «Reduce Motion» toglie il tremolio.

## Parte A — la pagina «Data» a riquadri (OTA)

**Fatta** (#1780, 97eeb104, 2026-12-02; via del Coordinatore il
2026-12-01). Testi approvati dall'utente il 2026-12-01, foto del
simulatore il 2026-12-02 (`out/TASK-528/`). Il simulatore ha mostrato
tre difetti, corretti prima della merge: i «−» tagliati al bordo, lo
scorrimento fermo in modifica, i colori che cambiavano spostando. File
(previsti all'inizio, con le differenze sotto):

```
apps/mobile/src/runTiles/tiles.ts            (nuovo: i riquadri, le disposizioni di partenza)
apps/mobile/src/runTiles/tileStore.ts        (nuovo: disposizione per sport, keptList)
apps/mobile/src/runTiles/RunTiles.tsx        (nuovo: la griglia)
apps/mobile/src/runTiles/RunTileEditor.tsx   (nuovo: modifica, Add, dimensione, colore)
apps/mobile/src/runTiles/*.test.ts(x)        (nuovi)
apps/mobile/src/screens/RunDashboard.tsx     (DataPage usa RunTiles al posto di Kilometres/RunGrid/WatchHeart)
apps/mobile/src/theme/tokens.ts              (i temi dei riquadri)
apps/mobile/src/theme/runTileContrast.test.ts (nuovo)
apps/mobile/src/i18n/{it,de,fr,es}.ts        (le parole nuove; non locales/, che è del sistema)
apps/mobile/src/screens/RunDataHeart.test.tsx (in più, ok del Coordinatore: il battito è un riquadro)
docs/UI.md                                   («La navigazione»: la pagina «Data»; nella PR di chiusura)
```

In più nei nuovi: `tileValues.ts` (nome e numero di ogni riquadro),
`TileGuide.tsx` e `tileGuideSteps.ts` (i consigli di C; non `tileGuide.ts`,
che sul disco del Mac si confonde con `TileGuide.tsx`).

## Parte B — la Live Activity con gli stessi colori (nativa)

**Scritta**, bozza #1798 «DO NOT MERGE until the native cut» (il
Coordinatore: il prossimo taglio nativo non ha data, raccoglie 527, 528 B,
489 G2/C2b, 482 D). Scelte dell'utente del 2026-12-02: «Sempre, anche
corsa libera» (rivede il «solo con percorso» di ADR-0335) e «I primi
riquadri di Dati»: i primi tre riquadri con un numero, nei loro colori,
sulla schermata di blocco; nella pillola il primo a sinistra e il secondo
a destra. Deciso dall'agente: lungo un percorso le indicazioni restano in
cima e nella pillola, i riquadri sotto; il riquadro «Route» non va
nell'isola; niente attività a nuoto; un aggiornamento al secondo al più.
`ContentState` ha `tiles` e `route` opzionali, il modulo `supportsTiles()`:
con un OTA sulla 1.2.0 il JS vede che manca e tiene l'attività di oggi.
File: `targets/live-activity/{MuWRunAttributes,RunLiveActivity}.swift`,
`modules/live-activity/{index.ts,ios/*.swift}`, `src/navigation/liveActivity.ts`
(+test), `src/navigation/useFreeRun.ts`, `src/screens/RunDashboard.tsx` (la
disposizione sale alla scheda), `src/runTiles/liveTiles.ts` (+test).
Restano: la merge al taglio nativo, uno sguardo su un iPhone vero alla
schermata di blocco e all'isola, poi la chiusura del task.

## Parte C — la guida

**Fatta**. Scelta dell'utente del 2026-12-01 «Prima volta + How MuW
works»: tre consigli sopra i riquadri la prima volta che si apre «Data»
(in #1780) e un paragrafo con quattro punti in «Run a route» di «How MuW
works», nelle cinque lingue (#1788, 2026-12-02: la guida ha già 12
sezioni, il massimo di `documents.test.ts`). Testi approvati dall'utente
il 2026-12-01.

## Criteri di accettazione

- [x] A: senza modifiche, ogni sport mostra gli stessi numeri di oggi
      nello stesso ordine (test per corsa, bici, canoa, nuoto).
- [x] A: tenendo premuto si entra in modifica; si aggiunge, si toglie, si
      sposta, si ridimensiona (3 misure) e si ricolora un riquadro; «Done»
      salva; riaperta l'app la disposizione di quello sport è la stessa
      (anche nel simulatore).
- [x] A: 4,5:1 del testo su ogni colore di ogni tema (test).
- [x] A: tutto si fa anche con VoiceOver; «Reduce Motion» senza tremolio.
- [x] A: nessuna dipendenza nuova; nessun colore fuori da `tokens.ts`.
- [ ] B: la Live Activity mostra i primi riquadri nei loro colori, anche
      nella corsa libera (codice e test in #1798; manca la build nativa).
- [x] C: la guida dove l'utente l'ha scelta.

## Fuori scope

- Le pagine «Map» (i tre numeri sotto la mappa) e «Compass»: restano come
  sono. Se l'utente le vuole a riquadri, è un'aggiunta dopo A.
- Più pagine dati come i Garmin (scartato dall'utente nella parte 0).
- La ruota dei colori libera (scartata dall'utente).
- Numeri nuovi (cadenza, potenza…): solo quelli che la corsa ha già.
- La disposizione sul server o fra telefoni.
- L'Apple Watch.

## Esito

*(a fine task)*
