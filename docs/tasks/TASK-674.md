# TASK-674 — Le misure del corpo una volta al mese: promemoria, modulo unico, tabella e analisi

**Stato**: Parte 0 chiusa il 2026-12-23 — otto scelte dell'utente, testi
approvati; privacy senza righe nuove, confermata dal Coordinatore.
Parte A (promemoria e scheda, spenta) in `main` con #2486 (a66e3758,
2026-12-23); parte B (peso e altezza nel modulo, spenta) in `main` con
#2498 (8a0e439c); parte C (tabella e riepilogo, spenta) in `main` con
#2504 (91aeed95), più la correzione del passo in PR #2511.
**Origine**: richiesta dell'utente del 2026-12-22: «aggiungi la sezione
misurazioni corporee nel quale l'utente deve inserire una volta al mese le
sue misurazioni: altezza, peso, circonferenza bicipite, pancia…», poi
«tabelle, analisi».
**Allarga**: TASK-624 («Le misure del corpo accanto al peso»). Il task file
di 624 non si tocca: è della sua sessione.
**Filone**: Allenamento / Alimentazione.
**ADR**: ADR-0397, precisazione 17 (numero dal Coordinatore, fork 7,
2026-12-22): cambia la scelta 2 di 624 («nessun promemoria»).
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

7. **Gravidanza (TASK-673)** (2026-12-23): finché in «My cycle» è
   segnata una gravidanza, la notifica del 1° del mese e la scheda nel
   diario si fermano, e il riepilogo e le differenze nella tabella non si
   mostrano (restano i valori); le misure già scritte restano e si può
   continuare a scriverle; tutto riparte quando la gravidanza non è più
   segnata: **«Sì, così»**. Il legame si costruisce quando 673 è in
   `main`; il testo della pausa si approva allora.
8. **I testi** (2026-12-23): i 15 della tabella qui sotto, mostrati in
   cinque colonne: **«Sì, approvo»**.

## Testi (approvati dall'utente il 2026-12-23, «Sì, approvo»)

Riusati senza cambiarli: Weight, Height, Edit, Save, Not now, Add
measurements, Month, Summary, Change («Differenza»), All@@weight e i
cinque nomi `@@measure` di 624. I testi 3 e 4 sono quelli della notifica:
nella schermata di blocco nessun numero e nessuna parola sul corpo.

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | Remind me every month | Ricordamelo ogni mese | Erinnere mich jeden Monat | Rappelle-le-moi chaque mois | Recuérdamelo cada mes |
| 2 | A notification on the 1st of each month. | Una notifica il 1° di ogni mese. | Eine Mitteilung am 1. jedes Monats. | Une notification le 1er de chaque mois. | Una notificación el día 1 de cada mes. |
| 3 | Your monthly check-in (titolo della notifica) | Il tuo appuntamento del mese | Dein Monatstermin | Ton rendez-vous du mois | Tu cita del mes |
| 4 | Open MuW when you have a minute. (testo della notifica) | Apri MuW quando hai un minuto. | Öffne MuW, wenn du eine Minute hast. | Ouvre MuW quand tu as une minute. | Abre MuW cuando tengas un minuto. |
| 5 | Time for your measurements | È ora delle misure | Zeit für deine Maße | C'est l'heure de tes mensurations | Es hora de tus medidas |
| 6 | Last time: {date} | L'ultima volta: {date} | Letztes Mal: {date} | La dernière fois : {date} | La última vez: {date} |
| 7 | Saved as today's weigh-in. | Si salva come pesata di oggi. | Wird als heutiges Wiegen gespeichert. | Enregistré comme pesée du jour. | Se guarda como pesada de hoy. |
| 8 | Your height in Settings changes too. | Cambia anche la tua altezza in Impostazioni. | Ändert auch deine Größe in den Einstellungen. | Ta taille dans Réglages change aussi. | También cambia tu altura en Ajustes. |
| 9 | Monthly table | Tabella mensile | Monatstabelle | Tableau mensuel | Tabla mensual |
| 10 | The table starts with your first measurements. | La tabella parte con le tue prime misure. | Die Tabelle beginnt mit deinen ersten Maßen. | Le tableau commence avec tes premières mensurations. | La tabla empieza con tus primeras medidas. |
| 11 | {name}, {month}: {value}, {change} from the month before (lettore di schermo) | {name}, {month}: {value}, {change} dal mese prima | {name}, {month}: {value}, {change} zum Vormonat | {name}, {month} : {value}, {change} par rapport au mois précédent | {name}, {month}: {value}, {change} respecto al mes anterior |
| 12 | {count} months | {count} mesi | {count} Monate | {count} mois | {count} meses |
| 13 | From {from} to {to} | Da {from} a {to} | Von {from} auf {to} | De {from} à {to} | De {from} a {to} |
| 14 | Per month | Al mese | Pro Monat | Par mois | Por mes |
| 15 | The summary starts with your second month. | Il riepilogo parte dal secondo mese. | Die Übersicht beginnt mit deinem zweiten Monat. | Le résumé commence avec ton deuxième mois. | El resumen empieza con tu segundo mes. |

## Privacy (confermata dal Coordinatore, fork 7, il 2026-12-23)

**Nessuna riga nuova.** Le misure, le pesate e l'altezza restano dove
sono, solo sul telefono: valgono le frasi di #2413 («your weigh-ins, your
body measurements … are kept on your phone only», cancellate con
l'account). I promemoria locali che l'app ha già («Remind me at 8»,
ADR-0371) non hanno una riga nell'informativa, che parla solo di email e
push.

Perché la frase resti vera, tre vincoli sul codice:

- il promemoria è **solo locale**: nessun token push, niente al server;
- il testo della notifica **non mostra numeri né misure** nella schermata
  di blocco (testi 3 e 4);
- acceso o spento e la data dell'ultimo promemoria **seguono l'account**
  (una riga in `account/phoneOwners.ts`), e **uscendo dall'account la
  notifica programmata si annulla**.

## Il come (deciso dall'agente su delega dell'utente)

- **Interruttore** `MEASURE_MONTH_ON = false` in un file nuovo; vale solo
  con `MEASUREMENTS_ON` acceso.
- **Notifica**: `expo-notifications`, tipo MONTHLY (giorno 1, ore 9),
  identificatore e `kind` propri come `gym/planReminder.ts`, così non
  tocca le altre notifiche locali; il permesso si chiede quando si accende
  l'interruttore; toccarla apre il modulo. Se MONTHLY non regge su
  Android: date singole, riprogrammate all'apertura dell'app.
- **Stato del promemoria** (acceso o no, giorno dell'ultimo «Not now»): un
  file a parte dell'account (`ownedKept`), cancellato con l'account; non
  dentro `body-measurements.json`, che un'app più vecchia riscriverebbe
  perdendolo. Cambiando account la notifica si toglie.
- **Scheda**: nel diario accanto a «Time to weigh in»; dovuta quando c'è
  almeno una misura scritta e nessuna delle cinque nel mese in corso.
- **Modulo**: «Weight» scrive con `withWeighIn` in `weigh-ins.json`;
  «Height» legge e scrive il profilo del corpo. Nessun dato doppio.
- **Tabella**: calcolata sul telefono da `body-measurements.json` e
  `weigh-ins.json`; per ogni mese l'ultimo valore; la differenza è dal
  mese precedente che ha quel valore.
- **Riepilogo**: primo e ultimo valore mensile del periodo, differenza,
  passo = differenza diviso i mesi tra i due, al decimo; serve un secondo
  mese, altrimenti il testo 15. Colori neutri dai token.
- **Gravidanza**: una sola funzione che chiede a 673 se fermare richiami
  e analisi; finché 673 non è in `main` risponde sempre no.
- Niente server, niente migrazione, niente dipendenze, niente nativo.

## Parti

- **A — promemoria e scheda (spente)**: testi 1–6.
- **B — peso e altezza nel modulo (spenti)**: testi 7–8.
- **C — tabella e riepilogo (spenti)**: testi 9–15.
- **D — accensione**: foto dal simulatore (sezione con l'interruttore,
  scheda, modulo, tabella, riepilogo; anche in italiano e con le miglia)
  → sì dell'utente → interruttore → OTA del Coordinatore → prova della
  notifica sul telefono, iPhone e Android.
  Nella prova (dal Coordinatore, 2026-12-23): su Android il tipo MONTHLY
  di expo-notifications 57.0.20 si riarma dopo ogni scatto e al riavvio
  del telefono (letto nel codice, mai provato su un telefono); uscendo
  dall'account nessuna notifica resta programmata, entrando con un altro
  solo se lui l'ha accesa; cambiando lingua la notifica è nella nuova.
- **E — gravidanza**: quando TASK-673 è in `main`.

## File toccati

- Parte 0: `docs/tasks/TASK-674.md`, `docs/DECISIONS.md` (precisazione
  17), `docs/STATUS.md` (la voce di 674).
- A: nuovi `body/measureReminder.ts`, `body/measureMonthOn.ts`,
  `nutrition/MeasuresDueCard.tsx` e i loro test; a turno
  `nutrition/MeasurementsSection.tsx` (l'interruttore),
  `nutrition/DiaryView.tsx` (la scheda), `account/phoneOwners.ts` (una
  riga), `i18n/{it,de,fr,es}.ts`.
- B: `nutrition/MeasurementsForm.tsx` e il suo test; `i18n` a turno.
- C: nuovi `body/measureMonths.ts`, `nutrition/MeasureTablePage.tsx` e i
  loro test; a turno l'aggancio in `nutrition/MeasurementsSection.tsx` e
  in `nutrition/WeightPage.tsx` (oggi di TASK-652); `i18n` a turno.

`MeasurementsSection.tsx` e `MeasurementsForm.tsx` sono di 624 fino alla
sua parte C. La lista di ogni parte la approva il Coordinatore prima del
codice.

## Dove si riparte

Parte 0 chiusa il 2026-12-23 sul ramo `docs/TASK-674-part-0`, senza PR:
ramo e commit al Coordinatore. Il codice parte **dopo 624 C**
(`MEASUREMENTS_ON` acceso), in un contesto nuovo: chi riprende chiede al
Coordinatore il via e la lista dei file di A, poi B e C; ogni parte
spenta, D solo col sì dell'utente alle foto.

**Parte A (2026-12-23)**: PR #2486, ramo `feat/TASK-674-a-monthly-reminder`,
via del Coordinatore (fork 7) su tutti i file, `notificationTap.ts` e
`openTarget.ts` compresi. Fatto, spento (`MEASURE_MONTH_ON = false` in
`body/measureMonthOn.ts`):

- `body/measureReminder.ts`: impostazione per account in
  `measure-month.json` (`ownedKept`: acceso o no, giorno dell'ultimo «Not
  now»); una notifica `muw-measure-month`, tipo MONTHLY giorno 1 ore 9
  nell'ora del telefono (fuso e ora legale seguono il telefono), dati
  `{ kind: "measure_month", owner }`; si risincronizza a ogni entrata e
  uscita dall'account (uscendo, o con la parte spenta, si annulla) e a
  ogni cambio di lingua. **Scelta (condizione 4 del Coordinatore)**: la
  notifica arriva ogni 1° anche se le misure del mese sono già state
  scritte quella mattina (una notifica ripetuta non salta un mese; il
  task dice «il 1° di ogni mese»); la scheda invece non compare.
- `body/measuresDoor.ts`: la porta del modulo, come `nutritionDoor`.
- `nutrition/MeasuresDueCard.tsx`: la scheda nel diario, col giorno vero
  del telefono (non il `day` del diario, difetto TASK-678 lasciato com'è);
  «Add measurements» apre il modulo di 624 in un suo foglio, quindi
  `WeightPage.tsx` (di 652) non si tocca.
- `nutrition/MeasureReminderSwitch.tsx`: «Remind me every month», nasce
  spento, il permesso si chiede solo accendendolo.
- Il tocco sulla notifica apre «Nutrition» e il modulo solo per l'account
  per cui era programmata; con un altro account niente.
- `src/startupModules.ts` carica `body/measureReminder.ts` con l'app
  (rimedio del Coordinatore): con gli `inlineRequires` di Metro (TASK-500)
  gli ascolti di entrata, uscita e lingua partirebbero solo dopo aver
  aperto «Nutrition», e uscendo prima la notifica del 1° resterebbe
  programmata. I test del modulo lo importano da soli e non lo vedevano:
  la prova è `__tests__/startupMeasures.test.ts`. Spenta, il caricamento
  non legge file e non chiede niente; `measuresDue()` sta a parte
  (`body/measuresDue.ts`) perché il modulo di avvio resti leggero.
- Permesso negato: la riga già in app di «Morning reminder»
  (`PUSH_NOT_ALLOWED`) con `OpenSettings`, nessun testo nuovo.
- Testi 1–6 nel blocco «TASK-674 A» dopo `// end of TASK-624 B`.

La riga `MEASURE_MONTH_FILE` in `account/phoneOwners.ts` è nella stessa
PR (turno del Coordinatore dopo #2484), con la sua prova. #2486 unita il
2026-12-23 (a66e3758).

**Parte B (2026-12-23)**: PR #2498, ramo `feat/TASK-674-b-weight-height`,
lista approvata dal Coordinatore. Nuovo `nutrition/MonthBodyBoxes.tsx`,
agganciato in `nutrition/MeasurementsForm.tsx` solo con l'interruttore
acceso (spento, il modulo è com'era, con prova): «Weight» scrive la pesata
del giorno con `writeWeighIn` (una al giorno: riscritta sostituisce quella
del giorno, mai una seconda; il peso del corpo la segue come dal diario) e
mostra quella del giorno se c'è; «Height» è il valore unico del profilo
(`saveBody`), senza storico. Chilogrammi e centimetri, o libbre, piedi e
pollici con le miglia, con i lettori e i limiti di «Body»
(`body/bodyFields.ts`). Lasciata com'era o svuotata, una casella non
cambia niente. Testi 7–8 nel blocco «TASK-674 B» dopo `// end of TASK-674
A`. `phoneOwners.ts` non serve: pesate e profilo sono già dell'account.
#2498 unita il 2026-12-23 (8a0e439c).

**Parte C (2026-12-23)**: PR #2504, ramo `feat/TASK-674-c-month-table`,
lista approvata dal Coordinatore (`WeightPage.tsx` passato a 674 dopo 652
A). Spenta: il link «Monthly table» manca e la sezione è identica a prima
(prova). Le sei condizioni del Coordinatore:

1. spenta come sopra;
2. il mese è quello del giorno scritto, il calendario del telefono:
   `body/measureMonthsZones.test.ts` gira in un Node figlio a Roma, New
   York, Auckland e UTC (sotto jest `TZ` non sposta niente), con fine mese
   e ora legale;
3. il passo al mese c'è solo con almeno un mese intero fra i due valori
   (15 nov → 15 dic sì, 30 nov → 1 dic no, 31 gen → 28 feb sì): sotto,
   «—»; con un solo mese niente riepilogo (testo 15). **Scelta
   (2026-12-23, deciso dall'agente su delega dell'utente, dopo la nota del
   Coordinatore)**: il passo divide la differenza per i giorni fra i due
   valori in mesi medi (giorni ÷ 30,4375), non per i mesi del calendario:
   dal 30 novembre al 1° gennaio sono 32 giorni, circa un mese, e col
   calendario sarebbero stati due, con il passo dimezzato. PR #2511;
4. kg/lb e cm/in come il resto: differenze sui valori salvati, arrotondate
   solo alla fine;
5. la colonna del mese resta ferma e le altre scorrono di lato (riga in
   `TabSwipeOwners.test.ts`); righe e colonne crescono col testo del
   telefono, nessun `numberOfLines`;
6. su e giù nello stesso grigio dei token, niente verde o rosso.

Calcolo in `body/measureMonths.ts`, pagina in
`nutrition/MeasureTablePage.tsx`; in pausa (TASK-673) niente riepilogo né
differenze, i valori restano. «{count} months» passa da `tPlural` con lo
stesso testo per i due casi (i periodi sono 3, 6, 12, mai 1). Testi 9–15
nel blocco «TASK-674 C» dopo `// end of TASK-674 B`.

#2504 unita il 2026-12-23 (91aeed95).

Poi: foto di A, B e C insieme in un turno solo al simulatore, in coda dal
Coordinatore («simulatore tuo»). Copia staccata e dati di prova pronti in
`/Volumes/T9/Progetti/tmp/TASK-674-shots`, copione e harness in
`/Volumes/T9/Progetti/tmp/TASK-674-turn/TURNO.md`. Poi una domanda sola a
Luca per accendere tutto insieme (D), E gravidanza.
