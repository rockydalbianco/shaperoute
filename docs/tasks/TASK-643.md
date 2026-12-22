# TASK-643 — Lo storico della palestra da Strong e Hevy (import da CSV)

**Stato**: In corso · parte 0 chiusa il 2026-12-22 (sei «Sì», testi
approvati); **A in `main`** con #2428 (b2269816, 2026-12-23): i dieci file
nuovi in `imports/`, nessuna schermata; privacy «nessuna frase» confermata
dal Coordinatore. Prossima B, dopo #2378 e #2402 (taglio nativo), quando il
Coordinatore dà il turno
**Fase**: 5 · **Branch**: `docs/TASK-643-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti), poi
`feat/TASK-643-<parte>-…` per ogni parte
**ADR**: nessuna nuova (proposta) · le scelte dell'utente vanno in
`sports/gym.md` come precisazione di ADR-0395 (l'allenamento scritto a
mano) e in `IMPORTAZIONI.md`. Nessuna migrazione, nessun server nuovo,
nessun nativo (se la domanda 2 resta com'è proposta).
**Dipende da**: TASK-484 (l'allenamento a mano, `source: "manual"`),
TASK-483 (lo storico di un esercizio, anche per nome), TASK-607 («Apps and
devices»): tutti in `main`. **Coda**: la parte B tocca
`settings/AppsDevicesPage.tsx`, oggi in #2378 (TASK-627) e #2402
(TASK-635), due bozze fino al taglio nativo: B parte dopo di loro, col
turno del Coordinatore.

## Da dove viene

Proposta 2 dello studio di prodotto del 2026-12-22 (round 6). L'utente:
«Sì, tutte e 5». Numero 643 dal registro del Coordinatore. Nessun doppione:
«strong», «hevy» assenti in app, server, task file, PR e DECISIONS (607 fa
Strava, 598 Garmin/Coros/Suunto, 484 un allenamento a mano per volta, 642
tanti voli IGC).

## Obiettivo

Chi arriva a MuW con anni di palestra in Strong o in Hevy porta lo storico
con sé: in «Apps and devices» sceglie il CSV esportato da quell'app, MuW
mostra un'anteprima («212 workouts · 38 exercises · 31 found in MuW, 7 as
your own») e con «Import» gli allenamenti entrano nella sua storia. Dal
giorno dopo «Last time», «History» col massimale stimato, il calendario e
l'adattamento delle schede (488) lavorano sui suoi pesi veri.

## Cosa c'è già (letto nel codice, `main` fb6b331f)

- **L'allenamento a mano** (`gym/byHand.ts`, TASK-484): `byHandRequest` fa
  un `PUT /me/gym-sessions/{key}` con `source: "manual"`, serie tutte
  `live: false` sparse nella durata, nessuna pausa, nessun recupero,
  nessuna scheda. Il server (`gym_sessions.py`) lo tiene fuori da livelli,
  classifica, badge, gioco, concorso, Apple Salute/Health Connect e dal
  giorno fatto della scheda; conta per «My activities», calendario, kcal
  dalla durata.
- **Il post è a parte**: il `PUT` salva solo l'allenamento (una corsa
  senza traccia); il post esiste solo se il telefono manda anche
  `drawing` (`useGymOutbox.saveRequest(key, request, post)`). Senza `post`
  l'allenamento sta solo in «My activities»: **niente Feed, niente
  notifiche, nessun server nuovo**.
- **La coda** (`gym/gymOutbox.ts`): al più **20** allenamenti in attesa
  per account (`MAX_GYM_WAITING`; oltre, `full`).
- **La chiave**: `gymKey(start)` = inizio in base 36 + 8 caratteri a caso
  (`^[a-z0-9]{8,40}$`). Lo stesso `PUT` mandato due volte è salvato una
  volta (201, poi 200 com'era).
- **Lo storico** (`gym_history.py`, TASK-483): legge gli allenamenti di
  ogni `source`, `manual` compresi; un esercizio fuori catalogo si
  riconosce per nome (`same_name`: spazi ripuliti, minuscole).
- **Il catalogo** (`fixtures/gym-exercises.json`): 106 esercizi, chiavi
  inglesi (`bench_press`, `lat_pulldown`, `romanian_deadlift`…), ognuno
  col suo tipo (`load`, `bodyweight`, `timed`, `cardio`). Un esercizio
  fuori catalogo è `name` (1–40 caratteri) senza muscoli, come «+
  Exercise».
- **I limiti del server**: nessun allenamento prima del **2020-01-01**
  (`EARLIEST_RUN`); al più **2000** attività per account
  (`MAX_ACTIVITIES`, poi 422); al più **500** serie per allenamento
  (`MAX_SETS`).
- **«Apps and devices»** (`settings/AppsDevicesPage.tsx`, 607): Strava,
  Apple Health, Apple Watch, «From a file» (GPX, TCX, FIT, IGC). La
  scelta del file: `imports/pickActivityFile.ts` (un file, copia nella
  cache cancellata dopo la lettura, 25 MB).

## I due formati (da verificare in A su un file vero)

- **Strong**: una riga per serie; `Date`, `Workout Name`, `Duration`
  («1h 5m»), `Exercise Name` («Bench Press (Barbell)»), `Set Order` (numero,
  oppure `W` riscaldamento, `D` drop, `F` cedimento), `Weight`, `Reps`,
  `Distance`, `Seconds`, `Notes`, `Workout Notes`, `RPE`; separatore `,` o
  `;` secondo la versione; le esportazioni vecchie non dicono l'unità del
  peso, le nuove hanno `Weight Unit`; righe `Rest Timer` nelle più nuove.
- **Hevy**: una riga per serie; `title`, `start_time`, `end_time`,
  `description`, `exercise_title`, `superset_id`, `exercise_notes`,
  `set_index`, `set_type` (`normal`, `warmup`, `dropset`, `failure`),
  `weight_kg` **o** `weight_lbs`, `reps`, `distance_km` **o**
  `distance_miles`, `duration_seconds`, `rpe`.
- **Le ore** non hanno fuso orario in nessuno dei due: si leggono
  sull'orologio del telefono, come un allenamento a mano.

## Come si fa (deciso dall'agente su delega dell'utente)

- **Tutto sul telefono**: il CSV si legge sul telefono e la sua copia
  nella cache si cancella subito, come oggi; il file non sale mai.
- **Funzioni pure prima** (A): `strongCsv.ts`, `hevyCsv.ts` → una lista
  comune di allenamenti (inizio, durata, esercizi, serie con i valori del
  loro tipo); `importNames.ts`, la tabella dei nomi → catalogo;
  `importedWorkouts.ts` → un `GymSessionRequest` per allenamento con
  `source: "manual"`. Nessuna libreria CSV nuova: un lettore piccolo con
  virgolette e i due separatori, coi suoi test.
- **Il tipo di serie** di un esercizio fuori catalogo dalle colonne:
  peso e ripetizioni → `load`; solo ripetizioni → `bodyweight`; solo
  secondi → `timed`; distanza o secondi su una macchina → `cardio`.
- **La chiave è fissa**: inizio in base 36 + 8 caratteri da un hash del
  nome dell'app e del titolo dell'allenamento, al posto del caso. Lo
  stesso file importato due volte manda gli stessi `PUT`: il server
  risponde 200 «com'era» e si conta come «Already imported».
- **Le serie nella durata**: `at_s` sparsi come in `setsOfRows`, perché
  nessuno dei due file dà l'ora di ogni serie; durata assente o zero →
  un minuto a serie, al più 24 ore.
- **Una coda, un allenamento alla volta**, come la 642: mai più di 20 in
  attesa per colpa dell'import; senza rete si ferma e riprende; «Stop»
  ferma dopo quello in corso, gli entrati restano.
- **File nuovi dove si può**: `byHand.ts`, `gymKey.ts`, `gymOutbox.ts`,
  `pickActivityFile.ts` non cambiano (si leggono); `useGymOutbox.ts` solo
  se serve sapere quando la coda scende (da vedere in B, con la lista al
  Coordinatore).
- **Interruttore**: `imports/gymImportSwitch.ts`, spento fino alla parte C.

## Domande all'utente (una alla volta, con la proposta)

1. **Quali app e dove.** Proposta: Strong e Hevy, il loro CSV, un file per
   volta (ognuna esporta tutto lo storico in un file solo); in «Apps and
   devices» una riga «From Strong or Hevy» sotto «From a file»; prima di
   importare un'anteprima con i conti e «Import».
   **Risposta dell'utente (2026-12-22): «Sì»** — Strong e Hevy, il loro
   CSV, un file per volta; riga «From Strong or Hevy» sotto «From a file»
   in «Apps and devices»; anteprima coi conti, poi «Import».
2. **Chi li vede, cosa contano.** Proposta: solo in «My activities», con
   «Imported»; nessun post, mai nel Feed, nessuna notifica; come un
   allenamento scritto a mano: contano per «Last time», «History», il
   calendario e le kcal; non per livelli, classifica, badge, Apple
   Salute, né per il giorno fatto della scheda.
   **Risposta dell'utente (2026-12-22): «Sì»** — solo in «My activities»
   con «Imported», `source: "manual"`, nessun post né notifica; contano
   e non contano come un allenamento scritto a mano. Nessun server.
3. **I nomi degli esercizi.** Proposta: una tabella fissa dei nomi più
   comuni delle due app → catalogo («Bench Press (Barbell)» →
   `bench_press`); gli altri entrano col nome del file (40 caratteri)
   come esercizi suoi, senza muscoli; l'anteprima dice quanti trovati e
   quanti «as your own»; nessuna schermata per abbinarli a mano, per ora.
   **Risposta dell'utente (2026-12-22): «Sì»** — tabella fissa dei nomi
   comuni → catalogo; gli altri col nome del file (≤ 40 caratteri), senza
   muscoli, storico per nome; conti nell'anteprima; niente abbinamento a
   mano.
4. **Doppioni e limiti.** Proposta: lo stesso allenamento importato due
   volte entra una volta; uno che si sovrappone nel tempo a un allenamento
   di palestra già in MuW si salta; quelli prima del 2020 si saltano e si
   contano; se lo storico non sta nelle 2000 attività dell'account entrano
   i più recenti, e l'anteprima lo dice.
   **Risposta dell'utente (2026-12-22): «Sì»** — chiave fissa (stesso
   file → «Already imported»); saltato chi si sovrappone a un allenamento
   di palestra già in MuW; prima del 2020 saltati e contati; oltre le
   2000 attività entrano i più recenti, l'anteprima dice quanti restano
   fuori.
   **Lo stesso file importato due volte**: ogni allenamento ha la stessa
   chiave fissa, il `PUT` risponde 200 «com'era» e nulla cambia; prima
   ancora, l'anteprima confronta le chiavi con «My activities» e la coda
   e li conta in «Already imported», senza rimandarli. Un file
   riesportato dopo aver cambiato un allenamento nell'altra app (stesso
   inizio, stesso titolo) non lo aggiorna: resta quello importato prima.
5. **Unità e cosa si butta.** Proposta: kg o lb dall'intestazione del
   file; dove non c'è (Strong vecchio) le unità di MuW, con «kg · lb»
   nell'anteprima per cambiarle; si buttano riscaldamento, note, RPE/RIR
   (esclusi da 491), superserie e timer di recupero; drop e cedimento
   restano serie normali.
   **Risposta dell'utente (2026-12-22): «Sì»** — kg/lb dall'intestazione,
   altrimenti le unità di MuW con «kg · lb» nell'anteprima; scartati
   riscaldamento, note, RPE/RIR, superserie, timer di recupero; drop e
   cedimento come serie normali.
6. **La privacy.** Proposta: nessuna frase nuova — il file resta sul
   telefono e ogni allenamento sale con gli stessi dati di uno scritto a
   mano, già nella privacy (TASK-484); da far vedere al Coordinatore.
   **Risposta dell'utente (2026-12-22): «Sì»** — nessuna frase nuova;
   il Coordinatore la vede al suo turno della privacy.
   **Le tre condizioni** (Coordinatore, 2026-12-22): «nessuna frase» vale
   solo se (a) il CSV si legge sul telefono e non sale mai come file;
   (b) al server arrivano solo allenamenti a mano ordinari, coi campi di
   484 (inizio, fine, serie: esercizio o nome, tipo, ripetizioni, kg,
   secondi, distanza; `show_exercises`, `source: "manual"`); (c) nient'altro
   del file si tiene, né sul telefono né sul server: note, titolo
   dell'allenamento, RPE, peso corporeo, nome dell'account dell'altra app.
   Il titolo serve solo per la chiave (un hash) e non si salva. Se una
   parte futura volesse tenere note o peso corporeo, si torna dal
   Coordinatore per la frase.
7. **I testi** nelle cinque lingue (en/it/de/fr/es), scritti per intero in
   chat e approvati prima del codice.
   **Risposta dell'utente (2026-12-22): «Approvo tutto»** — la tabella
   sotto.

## I testi (approvati dall'utente il 2026-12-22, «Approvo tutto»)

Già nell'app e riusati: «{count} workout(s)», «{count} exercise(s)»,
«Stop», «Cancel», «Imported». Le righe 13–15 sono le stesse chiavi di
TASK-642 (righe 4–6): una traduzione per tutti e due. I plurali con
`tPlural` (a = uno, b = più).

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | From Strong or Hevy | Da Strong o Hevy | Aus Strong oder Hevy | Depuis Strong ou Hevy | Desde Strong o Hevy |
| 2 | Your gym history from a CSV export. It stays in My activities, out of the Feed. | Lo storico della palestra da un CSV esportato. Resta in Le mie attività, fuori dal Feed. | Dein Trainingsverlauf aus einem CSV-Export. Er bleibt in Meine Aktivitäten, außerhalb des Feeds. | Ton historique de salle depuis un export CSV. Il reste dans Mes activités, hors du Feed. | Tu historial de gimnasio desde una exportación CSV. Se queda en Mis actividades, fuera del Feed. |
| 3 | Import gym history | Importa lo storico della palestra | Trainingsverlauf importieren | Importer l'historique de salle | Importar historial de gimnasio |
| 4 | In Strong or Hevy, export your workouts as CSV from Settings, then choose the file here. | In Strong o Hevy esporta gli allenamenti in CSV dalle Impostazioni, poi scegli il file qui. | Exportiere in Strong oder Hevy deine Trainings als CSV in den Einstellungen und wähle dann hier die Datei. | Dans Strong ou Hevy, exporte tes séances en CSV depuis les Réglages, puis choisis le fichier ici. | En Strong o Hevy, exporta tus entrenamientos en CSV desde Ajustes y luego elige el archivo aquí. |
| 5 | Choose file | Scegli il file | Datei wählen | Choisir le fichier | Elegir archivo |
| 6a | {count} found in MuW | {count} trovato in MuW | {count} in MuW gefunden | {count} trouvé dans MuW | {count} encontrado en MuW |
| 6b | {count} found in MuW | {count} trovati in MuW | {count} in MuW gefunden | {count} trouvés dans MuW | {count} encontrados en MuW |
| 7a | {count} with its own name | {count} col proprio nome | {count} mit eigenem Namen | {count} avec son propre nom | {count} con su propio nombre |
| 7b | {count} with their own name | {count} col proprio nome | {count} mit eigenem Namen | {count} avec leur propre nom | {count} con su propio nombre |
| 8a | {count} already imported | {count} già importato | {count} schon importiert | {count} déjà importée | {count} ya importado |
| 8b | {count} already imported | {count} già importati | {count} schon importiert | {count} déjà importées | {count} ya importados |
| 9a | {count} before 2020, left out | {count} prima del 2020, escluso | {count} vor 2020, ausgelassen | {count} avant 2020, laissée de côté | {count} anterior a 2020, no incluido |
| 9b | {count} before 2020, left out | {count} prima del 2020, esclusi | {count} vor 2020, ausgelassen | {count} avant 2020, laissées de côté | {count} anteriores a 2020, no incluidos |
| 10a | {count} left out: MuW keeps up to 2,000 activities | {count} escluso: MuW tiene al massimo 2000 attività | {count} ausgelassen: MuW speichert höchstens 2.000 Aktivitäten | {count} laissée de côté : MuW garde au plus 2 000 activités | {count} no incluido: MuW guarda hasta 2000 actividades |
| 10b | {count} left out: MuW keeps up to 2,000 activities | {count} esclusi: MuW tiene al massimo 2000 attività | {count} ausgelassen: MuW speichert höchstens 2.000 Aktivitäten | {count} laissées de côté : MuW garde au plus 2 000 activités | {count} no incluidos: MuW guarda hasta 2000 actividades |
| 11 | Weights in the file | Pesi nel file | Gewichte in der Datei | Poids dans le fichier | Pesos en el archivo |
| 12 | Import | Importa | Importieren | Importer | Importar |
| 13 | Importing {done} of {total}… | Importo {done} di {total}… | Importiere {done} von {total}… | Import de {done} sur {total}… | Importando {done} de {total}… |
| 14 | Waiting for a connection… | In attesa di connessione… | Warte auf eine Verbindung… | En attente de connexion… | Esperando conexión… |
| 15 | Import stopped | Importazione fermata | Import gestoppt | Import arrêté | Importación detenida |
| 16a | {count} workout added | {count} allenamento aggiunto | {count} Training hinzugefügt | {count} séance ajoutée | {count} entrenamiento añadido |
| 16b | {count} workouts added | {count} allenamenti aggiunti | {count} Trainings hinzugefügt | {count} séances ajoutées | {count} entrenamientos añadidos |
| 17 | This file is not a Strong or Hevy export. | Questo file non è un'esportazione di Strong o Hevy. | Diese Datei ist kein Export von Strong oder Hevy. | Ce fichier n'est pas un export de Strong ou Hevy. | Este archivo no es una exportación de Strong o Hevy. |
| 18 | Nothing new to import. | Niente di nuovo da importare. | Nichts Neues zu importieren. | Rien de nouveau à importer. | Nada nuevo que importar. |

Nell'anteprima le righe stanno su una riga unita da « · » («212 workouts
· 38 exercises · 31 found in MuW · 7 with their own name»); 8–10 solo
sopra zero; accanto all'11 «kg · lb» (simboli, non tradotti).

## Le parti

- **0** — questo file, le risposte, i testi (`sports/gym.md`,
  `IMPORTAZIONI.md`).
- **A** — le funzioni pure: i due lettori CSV, la tabella dei nomi, le
  richieste; file nuovi, test con CSV finti nei due formati (anche `;`,
  virgolette, kg/lb, righe di riscaldamento e di recupero). Nessuna UI.
- **B** — la riga in «Apps and devices», l'anteprima, la coda e il
  riepilogo, dietro l'interruttore spento; dopo #2378 e #2402, col turno
  del Coordinatore.
  Da A, pronti in `imports/importedWorkouts.ts`: `readGymCsv(bytes)`,
  `importPlan(file, unit, now)` (conti dell'anteprima: `found`, `own`,
  `before2020`, `unread`), `importChoice(workouts, already, room)`
  (`already` + `overlapping` = riga 8, `overCap` = riga 10); B dà
  `already` (chiavi di «My activities» e della coda, spans delle
  palestre) e `room` (2000 meno le attività dell'account), e manda
  `request` con `useGymOutbox().saveRequest(key, request)` senza post,
  al più 20 in coda.
- **C** — accensione, dopo la prova sul telefono col sì dell'utente.

## Criteri di accettazione (parte A)

- [ ] Un CSV di Strong (`,` e `;`, con e senza `Weight Unit`) e uno di
      Hevy (`weight_kg` e `weight_lbs`) danno gli stessi allenamenti
      attesi, ore sull'orologio del telefono, pesi in kg.
- [ ] I nomi della tabella vanno alla chiave giusta del catalogo; gli
      altri restano col loro nome (≤ 40 caratteri) e un tipo dalle colonne.
- [ ] Ogni richiesta è valida per il server: `source: "manual"`, serie
      non dal vivo dentro la durata, ≤ 500 serie, inizio dal 2020, finita
      prima di adesso; chiave fissa (stesso file → stesse chiavi).
- [ ] Le scelte delle domande 3–5 nei test.
- [ ] Test verdi (solo i file toccati).

## File toccati (previsti, parte A)

```
apps/mobile/src/imports/gymCsv.ts                (nuovo: il lettore CSV)
apps/mobile/src/imports/gymCsv.test.ts           (nuovo)
apps/mobile/src/imports/strongCsv.ts             (nuovo)
apps/mobile/src/imports/strongCsv.test.ts        (nuovo)
apps/mobile/src/imports/hevyCsv.ts               (nuovo)
apps/mobile/src/imports/hevyCsv.test.ts          (nuovo)
apps/mobile/src/imports/importNames.ts           (nuovo: la tabella dei nomi)
apps/mobile/src/imports/importNames.test.ts      (nuovo)
apps/mobile/src/imports/importedWorkouts.ts      (nuovo: le richieste)
apps/mobile/src/imports/importedWorkouts.test.ts (nuovo)
```

Parte B (prevista, lista al Coordinatore prima): `AppsDevicesPage.tsx`
(la riga), una pagina nuova d'anteprima e la sua coda, `gymImportSwitch.ts`,
`i18n/*` al turno dell'i18n; `sports/gym.md` e `IMPORTAZIONI.md` nel lotto
dei documenti.

## Fuori scope

- Altre app (Fitbod, JEFIT, FitNotes, Apple Salute), lo zip, più file in
  una volta.
- RPE/RIR, note, superserie, timer di recupero; il riscaldamento come
  serie marcata.
- Una schermata per abbinare a mano i nomi; cambiare in blocco chi vede
  gli allenamenti; post nel Feed degli allenamenti importati.
- Toccare server, `byHand.ts`, `gymKey.ts`, `gymOutbox.ts`,
  `pickActivityFile.ts`.

## Esito

*(a fine task)*
