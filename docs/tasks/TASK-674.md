# TASK-674 — Le misure del corpo una volta al mese: promemoria, modulo unico, tabella e analisi

**Stato**: Parte 0 aperta (2026-12-22) — scelte da 1 a 6 date, le altre in
corso, una alla volta. Nessun codice.
**Origine**: richiesta dell'utente del 2026-12-22: «aggiungi la sezione
misurazioni corporee nel quale l'utente deve inserire una volta al mese le
sue misurazioni: altezza, peso, circonferenza bicipite, pancia…», poi
«tabelle, analisi».
**Allarga**: TASK-624 («Le misure del corpo accanto al peso»). Il task file
di 624 non si tocca: è della sua sessione.
**Filone**: Allenamento / Alimentazione.
**ADR**: ADR-0397, precisazione 17 (riservata dal Coordinatore, fork 7, il
2026-12-22). Si scrive a parte 0 chiusa: cambia la scelta 2 di 624
(«nessun promemoria»).
**Numero**: dal Coordinatore (fork 7), 2026-12-22.

## Perché

Le misure di 624 si scrivono «quando si vuole»: senza un appuntamento ci si
dimentica, e con poche misure sparse il progresso non si legge. L'utente
vuole un rito mensile (peso, altezza e circonferenze insieme) e poi vedere
i mesi uno accanto all'altro, non un grafico per volta.

## Cosa c'è già (verificato su `main` 5a9f2f3c, 2026-12-22)

- **Le misure (624 A e B, spente, `MEASUREMENTS_ON = false`)**: cinque
  circonferenze (`waist`, `hips`, `chest`, `arm`, `thigh`) in
  `body-measurements.json`, solo sul telefono, per account; nella pagina
  del peso la sezione «Measurements», il modulo «Add measurements» con le
  cinque caselle, la pagina di una misura con grafico ed elenco. Manca la
  parte C di 624: foto dal simulatore → sì dell'utente → accensione.
- **Il peso**: le pesate in `weigh-ins.json` (`body/weighIns.ts`), una per
  giorno; la scheda «Time to weigh in» **dentro l'app** ogni 1, 2 o 4
  settimane oppure mai (`weighInDue`, `nutrition/WeighInCard.tsx`), con
  «Not now» che la toglie per 7 giorni. Non è una notifica.
- **L'altezza**: un valore solo nel profilo del corpo
  (`body/bodyProfile.ts`, `heightCm`), scritto in «Settings»
  (`settings/BodyPage.tsx`) e usato dalla stima del consumo
  (`body/energy.ts`, `nutrition/targetEstimate.ts`). Nessuno storico.
- **Le notifiche del telefono**: `expo-notifications` 57.0.20, già nel
  binario; l'app usa già notifiche locali (`gym/planReminder.ts`, DAILY,
  WEEKLY, DATE). Il tipo `SchedulableTriggerInputTypes.MONTHLY` (giorno,
  ora, minuto) esiste in questa versione: **nessun nativo nuovo**. Da
  provare su Android nella parte del promemoria; se non regge, date
  singole riprogrammate come fa `planReminder`.

## Paletti (dal Coordinatore, fork 7, 2026-12-22)

- **Ordine**: prima 624 C (accensione delle misure); il codice di 674
  parte dopo, sui file di `body/` che oggi sono di 624.
- **Una sola fonte**: il peso scritto nel modulo delle misure è la stessa
  pesata di `weigh-ins.json`, non una seconda; l'altezza è quella del
  profilo del corpo.
- **Incastro col peso**: TASK-652 «Trend» lavora su
  `nutrition/WeightPage.tsx`, `nutrition/WeightChart.tsx`,
  `body/weightTrend*.ts`: i suoi file non si toccano senza turno.
- **Promemoria**: notifica locale del telefono, mai dal server (il server
  non deve sapere né che le misure esistono né quando); il testo nella
  schermata di blocco senza numeri e senza parole sul corpo.
- **Tabelle e analisi**: tutto calcolato sul telefono; nessun giudizio
  («troppo», «ideale»); nessun rapporto (vita/fianchi, vita/altezza, BMI)
  mostrato come indicatore di salute, a meno che l'utente lo scelga.
- **TASK-673 (ciclo, gravidanza, bambino)**: in gravidanza le analisi
  delle misure si fermano. Il legame va scritto qui e nella precisazione.
- **Privacy**: se tutto resta sul telefono regge la frase di oggi («kept
  on your phone only», #2413); il promemoria è una riga da valutare: il
  turno privacy lo dà il Coordinatore.
- i18n a turno; interruttore proprio, spento; accensione col sì
  dell'utente dopo le foto dal simulatore.

## Scelte dell'utente (una alla volta, ognuna con la proposta)

1. **Il promemoria mensile** (2026-12-22): una notifica del telefono il 1°
   di ogni mese alle 9, che apre il modulo delle misure; spenta finché
   l'utente non la accende con un interruttore nella sezione; vive solo
   sul telefono, come «Ricordamelo alle 8» dei piani: **«una notifica
   grazie»**.
2. **Peso e altezza nel modulo** (2026-12-23): in cima al modulo delle
   misure la casella «Weight», facoltativa come le altre: scriverla salva
   la pesata del giorno, la stessa della pagina del peso (la vedono
   grafico e obiettivo, una sola fonte); «Height» si vede col valore del
   profilo e si cambia lì, ma resta un valore solo, quello del profilo,
   senza storico mese per mese: **«Sì, così»**.
3. **Quali misure** (2026-12-23): restano le cinque di 624 (vita,
   fianchi, petto, braccio, coscia), senza aggiungerne: il bicipite è
   «Arm», la pancia è «Waist»; ognuna resta facoltativa: **«Sì, le
   cinque»**.
4. **La scheda dentro l'app** (2026-12-23): oltre alla notifica, una
   scheda di richiamo nel diario di «Nutrition», dove oggi sta «Time to
   weigh in» (`nutrition/DiaryView.tsx`); la vede solo chi ha già scritto
   almeno una misura; compare dal 1° del mese finché non si scrivono le
   misure di quel mese; «Not now» la toglie per 7 giorni, come per il
   peso: **«Sì, anche la scheda»**.
5. **La tabella** (2026-12-23): una pagina che si apre dalla sezione
   delle misure; una riga per mese, il più recente in alto, con l'ultima
   misura scritta in quel mese (i mesi senza misure non compaiono); una
   colonna per il peso e una per ogni misura in uso (quelle mai scritte
   non compaiono); sotto ogni valore, in piccolo, la differenza dal mese
   prima: **«Sì, così»**.
6. **L'analisi** (2026-12-23): un riepilogo sopra la tabella, col periodo
   a scelta (3 mesi, 6 mesi, 12 mesi, tutto); per il peso e per ogni
   misura: da quanto a quanto nel periodo, la differenza e il passo medio
   al mese («Vita: da 92 a 88,5 cm · −3,5 cm · −0,6 cm al mese»). Solo
   numeri: nessun giudizio («troppo», «ideale»), nessun verde o rosso,
   nessun indice calcolato (BMI, vita/fianchi, vita/altezza): **«Sì, solo
   numeri»**. Il «Trend» del peso (TASK-652) resta nella pagina del peso:
   qui il peso entra solo coi numeri del mese.

## Domande ancora da fare

7. **Gravidanza (673)** — proposta: con la gravidanza segnata, promemoria
   e analisi si fermano; le misure già scritte restano.
8. **I testi**, tutti in cinque colonne (en, it, de, fr, es), compreso
   quello della notifica.
9. **Privacy**: la riga sul promemoria, se il Coordinatore la chiede.

## Parti (bozza, si fissa a parte 0 chiusa)

- **A — il promemoria (spento)**: file nuovi in `body/` per la notifica
  mensile e il suo interruttore.
- **B — il modulo unico (spento)**: peso e altezza nel modulo di 624.
- **C — tabella e analisi (spente)**: calcolo in `body/`, pagina in
  `nutrition/`.
- **D — accensione**: foto dal simulatore → sì dell'utente → interruttore
  → OTA del Coordinatore.

## File toccati

Parte 0: `docs/tasks/TASK-674.md`; a chiusura `docs/DECISIONS.md`
(precisazione 17) e la voce in `docs/STATUS.md`. I file del codice si
elencano a parte 0 chiusa, con la lista approvata dal Coordinatore.

## Dove si riparte

Ramo `docs/TASK-674-part-0`, senza PR: a parte 0 chiusa ramo e commit
vanno al Coordinatore. Chi riprende fa la domanda 2 e avanti, una alla
volta, e sposta ogni risposta in «Scelte dell'utente» con le parole
dell'utente.
