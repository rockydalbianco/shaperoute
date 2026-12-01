# TASK-528 — La pagina dati della corsa a riquadri, colorata e personalizzabile

**Stato**: In corso · parte 0 chiusa il 2026-12-01 (scelte dell'utente
fatte); A aspetta il via del Coordinatore sulla lista dei file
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
- **Vetro**: il vetro di TASK-469 (`expo-glass-effect`, già presente),
  tinto col colore del riquadro; dove il vetro vero non c'è, lo stesso
  colore a tinta piena, come fa già 469.
- **Trascinare** con `PanResponder` di React Native: niente dipendenze
  nuove. In modifica lo scorrimento di lato verso «Map» è spento, per non
  confondere i due gesti; «Done» in alto chiude la modifica.
- **Accessibilità**: in modifica ogni riquadro ha le azioni di VoiceOver
  «Move up», «Move down», «Size», «Colour», «Remove»: si fa tutto anche
  senza trascinare. «Reduce Motion» toglie il tremolio.

## Parte A — la pagina «Data» a riquadri (OTA)

Lista dei file al Coordinatore **prima** del codice. Prevista:

```
apps/mobile/src/runTiles/tiles.ts            (nuovo: i riquadri, le disposizioni di partenza)
apps/mobile/src/runTiles/tileStore.ts        (nuovo: disposizione per sport, keptList)
apps/mobile/src/runTiles/RunTiles.tsx        (nuovo: la griglia)
apps/mobile/src/runTiles/RunTileEditor.tsx   (nuovo: modifica, Add, dimensione, colore)
apps/mobile/src/runTiles/*.test.ts(x)        (nuovi)
apps/mobile/src/screens/RunDashboard.tsx     (DataPage usa RunTiles al posto di Kilometres/RunGrid/WatchHeart)
apps/mobile/src/theme/tokens.ts              (i temi dei riquadri)
apps/mobile/src/theme/runTileContrast.test.ts (nuovo)
apps/mobile/locales/*                        (le parole nuove, cinque lingue)
docs/UI.md                                   («La navigazione»: la pagina «Data»; nella PR di chiusura)
```

Le foto da una corsa simulata servono un turno di simulatore dal
Coordinatore.

## Parte B — la Live Activity con gli stessi colori (nativa)

Va con la prossima build nativa, col sì dell'utente. Prima del codice, una
domanda per volta all'utente: oggi la Live Activity c'è solo lungo un
percorso, con le indicazioni (ADR-0335); se deve esserci anche nella corsa
libera e quali numeri porta (i primi due riquadri della pagina «Data»?).
File: `targets/live-activity/*.swift`, `src/navigation/liveActivity.ts`,
`modules/live-activity/**`.

## Parte C — la guida

A fine A (e B), una domanda all'utente su dove sta la guida (un aiuto la
prima volta che si apre «Data» nell'app, una pagina in «About», il sito).

## Criteri di accettazione

- [ ] A: senza modifiche, ogni sport mostra gli stessi numeri di oggi
      nello stesso ordine (test per corsa, bici, canoa, nuoto).
- [ ] A: tenendo premuto si entra in modifica; si aggiunge, si toglie, si
      sposta, si ridimensiona (3 misure) e si ricolora un riquadro; «Done»
      salva; riaperta l'app la disposizione di quello sport è la stessa.
- [ ] A: 4,5:1 del testo su ogni colore di ogni tema (test).
- [ ] A: tutto si fa anche con VoiceOver; «Reduce Motion» senza tremolio.
- [ ] A: nessuna dipendenza nuova; nessun colore fuori da `tokens.ts`.
- [ ] B: la Live Activity usa il tema scelto (dopo le scelte dell'utente).
- [ ] C: la guida dove l'utente l'ha scelta.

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
