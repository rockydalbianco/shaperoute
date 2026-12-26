# TASK-690 — «I miei piani» più intuitivo e tasti di vetro in registrazione

**Stato**: In lavorazione — A in `main` dal 2026-12-25 (#2491), accesa solo
nell'app di prova; B dopo #1798, nella 1.3.0, al «tocca a te» del
Coordinatore; C: parte 0 chiusa, codice dopo TASK-704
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

## Parte C — parte 0 chiusa il 2026-12-25

### Scelte dell'utente

1. **«Sposta»** vale solo per questa settimana.
2. **«Cambia»**: i due allenamenti si scambiano il giorno, solo per questa
   settimana.
3. **«Salta»**: l'allenamento esce dalla settimana **senza recupero**, il
   giorno risulta saltato, il conteggio diventa «1 di 2», si può annullare
   fino a fine settimana.
4. **«Sposta» propone solo i giorni liberi** rimasti nella settimana; per un
   giorno occupato c'è «Cambia».
5. **«Si adatta a com'è andata»** passa dalla scheda del piano a dentro
   «Modifica»: stesso funzionamento, stesso valore.

Scelta dell'agente, detta all'utente insieme ai testi: «Salta» agisce subito,
senza conferma, con «Annulla» accanto.

### Testi approvati (cinque lingue, 2026-12-25)

I nomi dei tasti esistono già (`Start workout`, `Move`, `Swap`, `Skip`,
`Undo`, `Edit`, `Weeks`, `Table`, `Share`). Nuovi:

| en (chiave) | it | de | fr | es |
|---|---|---|---|---|
| Move to which day? | In quale giorno lo sposti? | Auf welchen Tag verschieben? | Déplacer à quel jour ? | ¿A qué día lo mueves? |
| Swap with which workout? | Con quale allenamento lo cambi? | Mit welchem Training tauschen? | Échanger avec quelle séance ? | ¿Con qué entrenamiento lo cambias? |
| Only this week: your plan stays the same. | Solo questa settimana: il piano resta uguale. | Nur diese Woche: Dein Plan bleibt gleich. | Seulement cette semaine : ton programme ne change pas. | Solo esta semana: tu plan no cambia. |
| No free days left this week. | Nessun giorno libero rimasto questa settimana. | Diese Woche ist kein Tag mehr frei. | Plus aucun jour libre cette semaine. | No quedan días libres esta semana. |
| No other workout to swap with this week. | Nessun altro allenamento da cambiare questa settimana. | Diese Woche gibt es kein anderes Training zum Tauschen. | Aucune autre séance à échanger cette semaine. | No hay otro entrenamiento para cambiar esta semana. |
| Skipped this week | Saltato questa settimana | Diese Woche übersprungen | Séance passée cette semaine | Omitido esta semana |
| You can undo this until Sunday. | Puoi annullare fino a domenica. | Du kannst das bis Sonntag rückgängig machen. | Tu peux annuler jusqu'à dimanche. | Puedes deshacerlo hasta el domingo. |
| New day: {day} | Nuovo giorno: {day} | Neuer Tag: {day} | Nouveau jour : {day} | Nuevo día: {day} |

### Dove si tengono i cambi della settimana (deciso col Coordinatore, 2026-12-25)

L'app legge l'allenamento del giorno da `sessionOn` e `todayPlans`
(`gym/program.ts`, `gym/plans.ts`); i giorni saltati del calendario li conta
il server dal piano (`gym_calendar.py`, `missed`). Un cambio tenuto solo sul
telefono farebbe risultare saltato il giorno di partenza.

Una colonna `jsonb` facoltativa in `gym_plans`, **migrazione 0143**, con i
cambi delle settimane: il lunedì, il giorno di partenza e quello d'arrivo
(nullo per «Salta»). Stesso schema di `program`: cambia solo se è stata
mandata (`model_fields_set`), null la svuota. Va nel passo 56 del server,
**col sì dell'utente**.

### C2 — il server: condizioni del Coordinatore

Bozza, un push solo, revisione indipendente prima di unirla. File:
`gym_plans.py`, `gym_calendar.py`, le loro fixture, la migrazione.

1. `GymPlanRequestBody` è `extra="forbid"`: un server vecchio risponde 422 a
   un'app che manda il campo. Quindi C3 si accende solo dopo il passo 56, e
   solo nell'app di prova. In lettura `isGymPlan` accetta campi in più.
2. Il lunedì è una **data** (anno-mese-giorno), non un istante. Il calendario
   di un mese legge anche il lunedì che cade nel mese prima.
3. Una sola funzione pura dice che cosa c'è in un giorno dopo i cambi; app e
   server passano le stesse prove da una fixture condivisa: «Sposta»;
   «Cambia» (due voci); «Salta» (resta fra i saltati, per scelta
   dell'utente); un cambio su un giorno che il piano non ha più (ignorato);
   due allenamenti nello stesso giorno; l'allenamento spostato ma fatto lo
   stesso nel giorno di prima.
4. I cambi vecchi si tengono, servono al calendario dei mesi passati, con un
   tetto (per esempio 200: escono i più vecchi).
5. Non finiscono nel piano pubblicato né in «Save as plan»
   (`GymPlanPostedBody`): una prova. Nella copia dei dati sì.
6. Per C3: tutti i punti dell'app che leggono il giorno del piano
   (promemoria, Home, widget, orologio), non solo la scheda; la lista va al
   Coordinatore con i file di C3.

### C3 — la settimana della gara (da TASK-704, 2026-12-26)

TASK-704 (PR 4) scrive nel piano, in `custom`, la settimana della gara: la
distanza di gara nel suo giorno e il giorno prima libero. I cambi della
settimana si applicano **sopra**, gara compresa.

- **Caso da coprire**: un «Salta» o uno «Sposta» messo su una domenica
  *prima* che la gara finisca lì. Quando il piano si riscrive, il cambio
  cadrebbe sulla gara e la salterebbe o la sposterebbe. Lo stesso se cambia
  la data della gara.
- **Proposta**: quando la guida scrive o sposta la settimana della gara,
  toglie i cambi di quella settimana (sia la vecchia sia la nuova, se cambia
  la data). Una prova con «Salta» messo prima, una col cambio di data.
- Un cambio su un giorno che la settimana non ha più è già ignorato (C2).
- **Da chiedere all'utente prima di C3**: se sul giorno della gara i tre
  tasti si vedono. Proposta: no, la data della gara si cambia da «Modifica».

### Ordine

- Il codice dell'app parte dopo che le quattro PR di TASK-704 sono in `main`
  (`GymPlanWizard.tsx`, `GymPlans.tsx`, `proposal.ts`, `plans.ts`): la lista
  dei file di C si fa su quel `main`.
- I piani con una gara forse non offriranno più modo e numero di settimane
  (lo chiede TASK-704): guardare che cosa mostra «Settimane».
- **C2** (server): bozza #2571, resta bozza fino al passo 56.
- **C1** (solo app): scheda nuova con «Inizia l'allenamento», giorni che si
  toccano, icone, interruttore dentro «Modifica». Dopo che le quattro PR di
  TASK-704 sono in `main`, al «tocca a te».
- **C3** (app): «Sposta», «Cambia», «Salta», dopo il passo 56.
- **Prima il server, poi l'app** (rilettura di #2571, 2026-12-26): il passo
  56 con la migrazione 0143 va in linea prima di ogni OTA con la C3. Un
  server di prima rifiuta l'intero piano (`422`) e l'app non può accorgersi
  della differenza. **Dopo la C3 pubblica il server non torna più indietro
  oltre #2571**; con la sola C2 tornare indietro è sicuro.
- Per la C3, dal server: `skipped` dice quali allenamenti mancano
  (`plan_days`, i giorni nel piano) solo quando la scheda ha cambi quella
  settimana; `weekDone.ts` deve usarlo, se no «2 di 3» conta come fatto un
  allenamento spostato. Le app già pubblicate, con un piano cambiato da
  un'app nuova, contano ancora così. I casi da passare sono in
  `fixtures/gym-week-changes.json`, che allora esce dall'elenco di
  `fixtureContract.test.ts`; «Save as plan» non deve copiare i cambi: una
  prova.
