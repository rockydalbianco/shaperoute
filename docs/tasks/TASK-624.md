# TASK-624 — Le misure del corpo accanto al peso

**Stato**: Done (2026-12-23) — A (#2369), B (#2374), privacy (#2413, sito
online il 2026-12-22) e C (#2474, 034c0069) in `main`, misure accese. Uscito
con l'OTA 49 (2026-12-25, d62ca915); provato dall'utente sul telefono il
2026-12-25 («Tutto ok»).
**Origine**: studio del 2026-12-18 (Pompo, `scan-2026-12-18/PROPOSTE.md`,
voce 4), «Sì, tutte e 5» dell'utente.
**Filone**: Allenamento / Alimentazione.
**ADR**: ADR-0397, precisazione 12 (nessuna ADR nuova, confermato dal
Coordinatore, fork 7, come le pesate di TASK-507 D).
**Numero**: dal Coordinatore (fork 7), 2026-12-18.

## Perché

Chi si allena in palestra e tiene il diario vede la bilancia ferma mentre la
vita scende: senza misure il progresso non si vede e si molla. Le misure
stanno accanto al peso (TASK-489 K1), con lo stesso grafico, senza
obiettivi.

## Scelte dell'utente (2026-12-18, una alla volta, ognuna con la proposta)

1. **Quali misure**: vita, fianchi, petto, braccio, coscia; un solo braccio
   e una sola coscia (niente destra/sinistra); ognuna facoltativa, si scrive
   solo quella che si vuole, quando si vuole: **«Sì, le cinque»**.
2. **Unità e frequenza**: centimetri, o pollici per chi usa le miglia (come
   peso e altezza), al decimo; una misura per giorno, la seconda dello
   stesso giorno sostituisce la prima; nessun promemoria: **«Sì, così»**.
3. **Dove**: nella pagina del peso, sotto «My goal weight», la sezione
   «Measurements» con una riga per misura (ultimo valore e differenza dalla
   prima); «Add measurements» apre un modulo con le cinque caselle insieme;
   una riga apre la pagina della misura (grafico come quello del peso, cm o
   differenza; settimane, mesi, tutto; l'elenco, ognuna da cambiare o
   togliere). Mai nel Feed né nel profilo: **«Sì, così»**.
4. **Dati**: come le pesate: solo sul telefono, dell'account entrato,
   cancellate quando si elimina l'account nell'app; mai al server, quindi
   non nella copia dei dati di «Settings»; nessun export: **«Sì, come le
   pesate»**.

Senza domanda, perché già deciso dalla proposta approvata: nessun
obiettivo, nessun «ideale», nessuna congratulazione sulle misure; vale
l'avviso medico di 489 già nella pagina dei termini.

## Testi (approvati dall'utente il 2026-12-18, «Sì, approvo»)

Riusati senza cambiarli: Edit, Save, Delete, Cancel, Change, Weeks, Months,
All@@weight, Today, Show more. «cm» e «in» non si traducono (come kg, lb).
Le chiavi 2–6 hanno il contesto `@@measure` («Chest» esiste già come
muscolo).

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | Measurements | Misure | Körpermaße | Mensurations | Medidas |
| 2 | Waist | Vita | Taille | Tour de taille | Cintura |
| 3 | Hips | Fianchi | Hüfte | Tour de hanches | Cadera |
| 4 | Chest | Petto | Brust | Tour de poitrine | Pecho |
| 5 | Arm | Braccio | Oberarm | Tour de bras | Brazo |
| 6 | Thigh | Coscia | Oberschenkel | Tour de cuisse | Muslo |
| 7 | Add measurements | Aggiungi misure | Maße hinzufügen | Ajouter des mensurations | Añadir medidas |
| 8 | No measurements yet | Ancora nessuna misura | Noch keine Maße | Pas encore de mensurations | Aún no hay medidas |
| 9 | Write only the ones you want. | Scrivi solo quelle che vuoi. | Trag nur die ein, die du möchtest. | Note seulement celles que tu veux. | Escribe solo las que quieras. |
| 10 | Write a measurement between {min} and {max}. | Scrivi una misura tra {min} e {max}. | Gib ein Maß zwischen {min} und {max} ein. | Écris une mesure entre {min} et {max}. | Escribe una medida entre {min} y {max}. |
| 11 | Since your first measurement, {date} | Dalla tua prima misura, {date} | Seit deiner ersten Messung, {date} | Depuis ta première mesure, {date} | Desde tu primera medida, {date} |
| 12 | One measurement so far: the line starts with the next. | Finora una sola misura: la linea parte con la prossima. | Bisher nur eine Messung: Die Linie beginnt mit der nächsten. | Une seule mesure pour l'instant : la ligne commence avec la suivante. | Por ahora una sola medida: la línea empieza con la siguiente. |
| 13 | All measurements | Tutte le misure | Alle Messungen | Toutes les mesures | Todas las medidas |
| 14 | Delete this measurement? | Eliminare questa misura? | Diese Messung löschen? | Supprimer cette mesure ? | ¿Eliminar esta medida? |
| 15 | {value}, {change} since the first (lettore di schermo) | {value}, {change} dalla prima | {value}, {change} seit der ersten | {value}, {change} depuis la première | {value}, {change} desde la primera |

## Privacy (approvata dall'utente il 2026-12-18, «Sì, approvo»)

`about/content/{en,it,de,fr,es}.ts`, sezione «Nutrition», i tre paragrafi
che elencano le pesate: si aggiunge la misura dopo le pesate. Va nel turno
privacy del Coordinatore, in `main` prima dell'accensione.

| | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | …, your weigh-ins, **your body measurements,** your goal weight and your milestones are kept on your phone only… | …, le tue pesate, **le tue misure del corpo,** il tuo peso obiettivo e le tue tappe restano solo sul tuo telefono… | …, deine Wiegungen, **deine Körpermaße,** dein Zielgewicht und deine Etappen bleiben nur auf deinem Handy… | …, tes pesées, **tes mensurations,** ton poids objectif et tes étapes restent uniquement sur ton téléphone… | …, tus pesadas, **tus medidas corporales,** tu peso objetivo y tus etapas se guardan solo en tu teléfono… |
| 2 | Your weigh-ins, **body measurements,** goal weight and milestones belong to the account… | Le pesate, **le misure del corpo,** il peso obiettivo e le tappe sono dell'account… | Deine Wiegungen, **deine Körpermaße,** dein Zielgewicht und deine Etappen gehören zu dem Konto… | Tes pesées, **tes mensurations,** ton poids objectif et tes étapes appartiennent au compte… | Tus pesadas, **tus medidas corporales,** tu peso objetivo y tus etapas son de la cuenta… |
| 3 | …except your weigh-ins, **body measurements,** goal weight and milestones, which are deleted… | …tranne le pesate, **le misure del corpo,** il peso obiettivo e le tappe, che si cancellano… | …außer deinen Wiegungen, **deinen Körpermaßen,** deinem Zielgewicht und deinen Etappen, die gelöscht werden… | …sauf tes pesées, **tes mensurations,** ton poids objectif et tes étapes, qui sont effacés… | …salvo tus pesadas, **tus medidas corporales,** tu peso objetivo y tus etapas, que se borran… |

(Le frasi intere mostrate all'utente sono le frasi di `main` 4c51ad6f con
la sola aggiunta in grassetto.)

## Il come (deciso dall'agente su delega dell'utente)

- **Un file a parte** `body-measurements.json` per account, scritto con
  `ownedKept` (TASK-566) come `weigh-ins.json`; non dentro `weigh-ins.json`,
  perché un'app più vecchia che lo riscrive (`weighInsFrom`) perderebbe le
  misure.
- Le misure in **centimetri** sul telefono, convertite solo per mostrarle;
  limiti per misura (cm): vita 40–200, fianchi 50–200, petto 50–200,
  braccio 15–80, coscia 25–120.
- Interruttore `MEASUREMENTS_ON = false` in un file nuovo.
- Il grafico riusa `nutrition/WeightChart.tsx` (`chartPoints`) senza
  cambiarlo.

## Parti

- **A — i dati (spenta)**: `body/measurements.ts`, `body/useMeasurements.ts`,
  `body/lengthUnits.ts`, `body/measurementsOn.ts` e i loro test (nuovi);
  una riga in `account/phoneOwners.ts` (il file si cancella con l'account)
  e il suo test. `phoneOwners.ts` è un file condiviso, toccato da #2365
  (617 A2), #2342 (603 C2), #2329 (614 A): il turno lo dà il Coordinatore.
- **B — le schermate (spenta)**: `nutrition/MeasurementsSection.tsx`,
  `nutrition/MeasurementPage.tsx`, `nutrition/MeasurementsForm.tsx` (nuovi),
  `nutrition/measureText.ts`, `nutrition/weightParts.tsx` (nuovi: le parti
  in comune con la pagina del peso), l'aggancio in `nutrition/WeightPage.tsx`,
  i testi in `i18n/{it,de,fr,es}.ts` (turno i18n, fatto il 2026-12-21).
  Le foto dal simulatore passano a C (decisione del Coordinatore del
  2026-12-22: con l'interruttore spento B non si vede).
- **C — accensione**, in quest'ordine: la privacy (turno privacy del
  Coordinatore, in coda dopo 603 C2 → 552 J → 616 C); **le foto dal
  simulatore** (turno simulatore del Coordinatore) della sezione, del
  modulo e della pagina di una misura, mostrate all'utente; il suo sì
  alle schermate; `MEASUREMENTS_ON = true`; poi l'OTA del Coordinatore e la
  prova sul telefono.

## File toccati

`apps/mobile/src/body/measurements*.ts`, `body/useMeasurements.ts`,
`body/lengthUnits*.ts`, `account/phoneOwners.ts` (+ test),
`nutrition/Measurement*.tsx`, `nutrition/measureText.ts`,
`nutrition/weightParts.tsx`, `nutrition/WeightPage.tsx` (+ test),
`i18n/{it,de,fr,es}.ts` (turno), `about/content/*.ts`,
`about/AboutPage.test.tsx`, `about/documents.test.ts`, `site/privacy/**`,
`site/tests/privacy.test.mjs` (turno privacy, #2413),
`docs/tasks/TASK-624.md`.

## Esito

- **A** — i dati, spenta: #2369, in `main` 499ca509 (2026-12-21).
- **B** — le schermate nella pagina del peso, spente: #2374, in `main`
  99bb5b2b (2026-12-22), dopo otto unioni con `main` per i blocchi di testi
  degli altri task in fondo alle tabelle.
- **Privacy** — le tre frasi approvate nelle cinque lingue, data
  22 dicembre 2026: #2413, in `main` b02ede0b; il sito copiato dal
  Coordinatore col sì dell'utente il 2026-12-22.
- **Foto** — turno simulatore del 2026-12-23 (iPhone 17, Expo Go, una
  copia di `main` con l'interruttore acceso solo lì, misure di prova):
  dieci foto in `out/TASK-624/shots` (vuoto, sezione, aggiunta, grafico
  della vita; chiaro, scuro e in pollici), viste dall'utente: «Sì, accendi».
- **C** — `MEASUREMENTS_ON = true`: #2474, in `main` 034c0069 (2026-12-23).
- **OTA 49** — pubblicato dal Coordinatore il 2026-12-25 (d62ca915): misure
  accese per tutti.

**Prova dell'utente sul telefono** (OTA 49), fatta il 2026-12-25 coi passi qui
sotto: «Tutto ok».
1. «Nutrition» → la pagina del peso: sotto le pesate c'è «Misure» con
   «Ancora nessuna misura» e «Aggiungi misure».
2. «Aggiungi misure»: scrivere solo la vita (per esempio 85) e «Salva»; la
   riga della vita mostra 85 cm, le altre non compaiono.
3. Aprire «Vita»: il numero grande, «Dalla tua prima misura, …», la lista
   con la misura; toccarla, cambiarla, poi cancellarla.
4. Con le miglia in «Impostazioni» la stessa misura è in pollici.

TASK-674 (le misure una volta al mese) parte da qui, in una sessione nuova.
