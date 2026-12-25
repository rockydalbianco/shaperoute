# TASK-607 — «Apps and devices» nelle Impostazioni e l'import da Strava

**Stato**: Parte A accesa sui telefoni con la OTA 44 (2026-12-16, da `180ba50f`); prova dell'utente fatta il 2026-12-22; i due passi «Strava → Apple Salute» in `main` (#2447, `6152b249`) · restano l'OTA (Coordinatore, col sì dell'utente) e uno sguardo sul telefono, poi la chiusura
**ADR**: ADR-0472 (Accettata, 2026-12-12)
**Branch**: `docs/TASK-607-part-0` (solo documenti, nessuna PR: la raccoglie
il lotto documenti del giorno)

## Obiettivo

Chi usa MuW trova in un solo posto delle Impostazioni tutto ciò che collega
l'app ad altre app e dispositivi (Strava, Apple Health, Apple Watch, i
file), e chi ha Strava può portare in MuW le attività fatte lì senza
esportare un file a mano.

## Da dove viene

Chiesto dall'utente il 2026-12-12, parole sue: «Trovami un modo di caricare
un'attività di Strava su MuW e anche di caricare le attività della Apple
Fitness», poi «Fai tipo una sezione nelle impostazioni, dove aggiungi,
connetti un'app device» e, alla proposta dell'import automatico da Strava,
«sì, grazie. Prepara la proposta». Numero e ADR dal Coordinatore (fork 6)
il 2026-12-12: task nuovo, non sotto TASK-598.

**Una scelta precedente che questa richiesta riapre.** Il 2026-11-23
(TASK-312 E) l'utente aveva scelto «Strava no (resta il file)». La
richiesta del 12-12 la riapre: la parte B si fa solo dopo le risposte alle
domande di §4, e fino ad allora la scelta del 23-11 resta quella valida.

## Parte 0 — lo studio (2026-12-12)

Solo documenti, nessun codice, nessun account aperto, nessun termine
accettato.

### 1. Cosa c'è già (visto su `main`, `01a5a489`)

| Cosa | Dove | Stato |
| --- | --- | --- |
| «Add past activity» → «From a file» (GPX, TCX, FIT, IGC; anche il GPX esportato da Strava) | TASK-312 A–B, ADR-0272, `apps/mobile/src/imports/` | in produzione |
| «Add past activity» → «From Apple Health» (allenamenti con traccia) | TASK-598 A, ADR-0464, `health/workoutRoutes.ts` | accesa, OTA 42 |
| Scheda del Feed «New from your watch» | TASK-598 B/F | accesa, OTA 42–43 |
| «Send to Strava» e la riga «Strava» nel gruppo SPORT delle Impostazioni | TASK-187, ADR-0156, `strava/StravaSetting.tsx`, `strava_client.py` (`SCOPE = "activity:write"`) | in produzione; MuW **scrive** su Strava, non legge |
| App dell'Apple Watch | `targets/watch/` | in produzione |

Quindi oggi le due cose chieste si possono già fare, ma da due punti
diversi e nessuno dei due è nelle Impostazioni; e da Strava solo col file.

### 2. Cosa resta agli altri task

- **TASK-547** (aperto: firma, poster, «sgrava» fuori dai nomi): resta suo
  tutto ciò che riguarda **mandare** a Strava — `strava.py` (firma),
  `StravaActivityRow.tsx`, `api/gpx.ts`, i suoi testi. `StravaSetting.tsx`
  **non** è nei suoi «File toccati». La parte B di questo task tocca
  `strava_client.py` e `strava.py` (stesso file di 547): solo dopo che 547 è
  chiuso, o a turno dal Coordinatore.
- **TASK-598** (import dall'orologio): restano suoi «From Apple Health», la
  scheda «New from your watch», la condivisione file (C), Health Connect
  (D), Garmin/Coros/Suunto (E, dopo la società). La pagina nuova **porta**
  alle sue funzioni, non le riscrive.
- **TASK-312**: i lettori dei file. Non si toccano.

### 3. Parte A — la pagina «Apps and devices» (proposta)

Solo app, nessun dato nuovo, nessuna migrazione, entra con un OTA.

Una riga «Apps and devices» nel gruppo SPORT delle Impostazioni apre una
pagina con:

1. **Strava** — la riga di oggi («Connect with Strava» / «Connected as …» /
   «Disconnect»), spostata qui. Nascosta dove l'API non ha Strava, come
   oggi.
2. **Apple Health** (solo iPhone) — cosa MuW legge e scrive, e un pulsante
   che apre «From Apple Health». iOS non dice a un'app se un permesso di
   *lettura* è stato dato: la riga non può scrivere «Connected», quindi
   dice cosa fa e porta alle impostazioni dell'iPhone.
3. **Apple Watch** (solo iPhone) — se l'app dell'orologio è installata, e
   come si installa.
4. **From a file** — «GPX, TCX, FIT or IGC from Strava, Garmin, Komoot…»,
   apre lo stesso selettore di «Add past activity».

Fuori dalla pagina, per ora: Garmin, Coros, Suunto (nessuna riga «soon»: è
una promessa, e dipende dalla società — domanda A3).

**File che A toccherebbe** (lista vera al Coordinatore a parte 0 chiusa):

```
apps/mobile/src/profile/SettingsPage.tsx        (una riga; a turno)
apps/mobile/src/strava/StravaSetting.tsx        (resta com'è, cambia dove vive)
apps/mobile/src/settings/AppsDevicesSetting.tsx (+ test)   (nuovo)
apps/mobile/src/settings/AppsDevicesPage.tsx    (+ test)   (nuovo)
apps/mobile/src/i18n/it.ts, de.ts, es.ts, fr.ts (blocco del task in fondo)
docs/UI.md
```

### 4. Parte B — l'import da Strava (proposta)

Server + app + informativa.

**Come funzionerebbe.** Chi collega Strava dà anche il permesso di lettura
(`activity:read`; `activity:read_all` solo se l'utente vuole anche le
attività «Only You» — domanda B3). In «Apps and devices» → Strava compare
«Import from Strava»: l'elenco delle attività recenti, l'utente sceglie
quali portare. Il server legge la traccia da Strava e la salva come una
corsa importata (`runs.source`, valore nuovo `'strava'`: serve per
cancellarle a «Disconnect» e per tenerle fuori dal Feed).

**Vincoli di Strava** (letti il 2026-12-12; da rileggere per intero prima
del codice):

- **I dati di un utente presi dall'API si mostrano solo a quell'utente**,
  anche se su Strava sono pubblici (API Policy,
  `strava.com/legal/api_policy`; pagina di supporto «API Agreement Update:
  How Data Appears on 3rd Party Apps»). Un'attività importata così **non
  può** andare nel Feed, nei gruppi, nella galleria, nella mappa Live, in
  classifiche. Il GPX esportato a mano non passa dall'API e non ha questo
  limite.
- **Niente uso dei dati dell'API in modelli AI** (aggiornamento del
  novembre 2024): le attività importate restano fuori da ogni testo o
  analisi fatta con un modello.
- L'accordo in vigore porta la data del 1° giugno 2026.

**Non ancora verificato** (non sono scelte, sono cose da leggere):

- quanti atleti Strava concede a un'app prima della sua revisione, e cosa
  chiede la revisione (a chi è intestata l'app, serve una società?);
- se l'import può partire da solo a ogni attività nuova (webhook) e con
  quali limiti di richieste;
- per quanto tempo si possono tenere i dati presi dall'API e cosa va
  cancellato quando l'utente toglie il permesso;
- le regole del marchio («Powered by Strava», «View on Strava») sulla
  pagina di import.

**Cosa cambia per chi è già collegato.** Oggi il consenso è solo
`activity:write`. Per l'import serve ripassare da Strava una volta; chi non
lo fa continua a usare «Send to Strava» come prima.

### 5. Domande all'utente (una per volta, con la proposta)

Parte B:

- **B1** — Le attività importate dal collegamento Strava restano private,
  visibili solo a chi le ha importate, senza pulsante per pubblicarle; chi
  vuole pubblicarne una usa «From a file». Proposta: sì. **Chiesta il
  2026-12-12, in attesa.** (Un «no» vuol dire: niente import dal
  collegamento, resta il file, come scelto il 23-11.)
  **Risposta dell'utente, 2026-12-12T03:06Z**, parole sue: «Dopo pubblicare
  sul feed anche e poi deve essere anche privata, volendo per poter contare
  le calorie». Cioè vuole **tutte e due**: poterla pubblicare nel Feed, e
  poterla tenere privata facendola contare per le calorie. La prima metà
  **non si può fare col collegamento Strava** (regola dell'API, §4): non è
  una scelta nostra. Proposta di ritorno (B1b, chiesta lo stesso giorno,
  in attesa): dal collegamento Strava l'attività entra privata e conta per
  le calorie; per pubblicarla nel Feed la stessa attività si prende dal
  file o da Apple Health, che non passano dall'API di Strava. Da scrivere
  nella pagina in modo che si capisca prima di importare. Nota: in
  «Nutrition», con «Use Apple Health» acceso, gli allenamenti che un'altra
  app scrive in Apple Health contano **già oggi** per le calorie
  (`nutrition/EnergySheet.tsx`, TASK-489 C2); se Strava scrive in Apple
  Health le sue attività, le calorie arrivano senza import. Da provare sul
  telefono dell'utente, non verificato.
  **B1b — risposta dell'utente, 2026-12-12T03:07Z: «Sì, così».** Dal
  collegamento Strava l'attività entra privata, senza pulsante per
  pubblicare, e conta per le calorie; per il Feed si usa «From a file» o
  «From Apple Health». La scelta «Strava no» del 2026-11-23 è superata
  per la sola parte privata.
- **B2** — L'import è a scelta (un elenco, l'utente tocca quelle che vuole)
  e non automatico, almeno finché il punto sul webhook non è verificato.
  Proposta: sì.
- **B3** — Solo le attività che su Strava non sono «Only You»
  (`activity:read`). Proposta: sì, il permesso più piccolo.
- **B4** — «Disconnect» cancella da MuW le attività importate da Strava,
  dopo averlo detto chiaramente nella conferma. Proposta: sì (è anche
  quello che le regole di Strava vanno verso).
- **B5** — Le importate restano fuori da Play, livelli e badge, come quelle
  da file (scelta del 2026-12-08 per 598). Proposta: sì.
- **B6** — La frase dell'informativa (en, it, de, fr, es) e i testi della
  pagina di import: da scrivere dopo B1–B5.

- **B2 — risposta dell'utente, 2026-12-12T03:09Z: «No, automatico».** Vuole
  che le attività arrivino da sole.

### 5b. La lettura delle regole di Strava (2026-12-12) — cambia la parte B

API Policy e API Agreement di Strava, in vigore dal 1° giugno 2026, lette
per intero dopo la risposta a B2. Corregge §4 e la proposta B1b: **quello
che avevo proposto (tenere l'attività in MuW, privata, e contarla per le
calorie) non è permesso dal collegamento Strava.**

- **§6.2**: i dati di Strava si tengono solo in una cache, **al massimo 7
  giorni**. **§6.4**: fuori da quella cache non si conservano. **§5.5**:
  vietato salvarli, loro o i dati derivati, in un archivio stabile, e
  vietato accumularli con chiamate ripetute. → Un'attività importata non
  può restare in «My activities».
- **§5.4**: vietato unire i dati di Strava con altri dati dell'utente «per
  questi o altri scopi», anche come dati derivati. → Niente calorie,
  totali, livelli. **§5.3**: nessun uso con modelli AI.
- **§2.3, §6.2**: si mostrano solo all'utente a cui appartengono (già in
  §4).
- **§7.4**: a «Disconnect» tutto cancellato, al più tardi entro 30 giorni,
  con conferma scritta all'utente (§2.5); una cancellazione fatta su Strava
  va riflessa entro 48 ore (§6.3).
- **§3.3**: livello Standard fino a 10 utenti (poi fino a 9 999), e chiede
  un **abbonamento Strava attivo** dello sviluppatore o degli utenti;
  ammissione a discrezione di Strava, senza tempi (§3.6). Una società non è
  richiesta dal testo.
- Webhook: i due testi non ne parlano; la guida per sviluppatori li
  consiglia al posto delle richieste ripetute. Non cambia il resto.
- Nel forum di Strava uno sviluppatore ha fatto la stessa domanda (diario
  privato + alimentazione, 23-10-2026): nessuna risposta dello staff.
- Marchio: non letto, non serve più.

**Cosa ne esce.** L'import dal collegamento Strava, come l'utente lo vuole
(B1b + B2), non si può fare rispettando le regole; violarle mette a rischio
anche «Send to Strava». «Send to Strava» (scrivere) non è toccato.

**Proposta nuova per la parte B (B7, chiesta il 2026-12-12, in attesa):**
la strada automatica passa da **Apple Health**, non dall'API. Se l'app di
Strava scrive i suoi allenamenti in Apple Health, MuW li vede già: la
scheda «New from your watch» li propone da sola (TASK-598 B), si possono
tenere, pubblicare o no, e «Nutrition» li conta per le calorie. Niente di
tutto questo è sotto le regole dell'API di Strava. Da fare: (1) provare sul
telefono dell'utente che un'attività di Strava arriva in Apple Health con
la traccia; (2) nella pagina «Apps and devices», la voce Strava spiega i
due passi (in Strava accendere Apple Health; in MuW «From Apple Health») e
tiene «Connect with Strava» per mandare. Su Android resta il file fino a
Health Connect (598 D). La parte B via API si chiude; ADR-0472 punti 2–4
da riscrivere dopo la risposta.

**B7 — risposta dell'utente, 2026-12-12T03:13Z: «Sì, da Apple Health».** La parte B via
API è chiusa (B3–B6 cadono); ADR-0472 riscritta. Resta la prova sul
telefono (un'attività di Strava in Apple Health, con la traccia) prima di
scrivere i due passi nella pagina.

Parte A:

- **A1** — Una riga «Apps and devices» nel gruppo SPORT che apre una
  pagina, con le quattro voci di §3. Proposta: sì.
- **A2** — I testi (sotto).
- **A3** — Nessuna riga «soon» per Garmin, Coros, Suunto. Proposta: sì,
  nessuna.

**A1 e A3 — risposta dell'utente, 2026-12-12T03:14Z: «Sì, va bene»** alla pagina
con le quattro voci (Strava, Apple Health, Apple Watch, «From a file»),
aperta da una riga del gruppo SPORT, senza righe «in arrivo» per Garmin,
Coros e Suunto (detto nella stessa proposta).

### 6. Testi proposti per A (da approvare, A2)

| en | it | de | fr | es |
| --- | --- | --- | --- | --- |
| Apps and devices | App e dispositivi | Apps und Geräte | Apps et appareils | Apps y dispositivos |
| Connect Strava, Apple Health, your watch or a file | Collega Strava, Apple Salute, l'orologio o un file | Strava, Apple Health, deine Uhr oder eine Datei verbinden | Connecte Strava, Apple Santé, ta montre ou un fichier | Conecta Strava, Apple Salud, tu reloj o un archivo |
| Apple Health | Apple Salute | Apple Health | Apple Santé | Apple Salud |
| MuW can save your activities there and, when you ask it to, read your workouts, heart rate and sleep. | MuW può salvarci le tue attività e, quando glielo chiedi, leggere allenamenti, battito e sonno. | MuW kann dort deine Aktivitäten speichern und, wenn du es möchtest, Trainings, Herzfrequenz und Schlaf lesen. | MuW peut y enregistrer tes activités et, quand tu le demandes, lire tes entraînements, ton rythme cardiaque et ton sommeil. | MuW puede guardar ahí tus actividades y, cuando se lo pides, leer tus entrenamientos, tu frecuencia cardíaca y tu sueño. |
| Change what MuW can read in the iPhone's Settings. | Cambia cosa MuW può leggere nelle Impostazioni dell'iPhone. | Was MuW lesen darf, änderst du in den Einstellungen des iPhones. | Change ce que MuW peut lire dans les Réglages de l'iPhone. | Cambia lo que MuW puede leer en los Ajustes del iPhone. |
| Apple Watch | Apple Watch | Apple Watch | Apple Watch | Apple Watch |
| MuW is on your watch. | MuW è sul tuo orologio. | MuW ist auf deiner Uhr. | MuW est sur ta montre. | MuW está en tu reloj. |
| Install MuW from the Watch app on your iPhone. | Installa MuW dall'app Watch del tuo iPhone. | Installiere MuW über die Watch-App auf deinem iPhone. | Installe MuW depuis l'app Watch de ton iPhone. | Instala MuW desde la app Watch de tu iPhone. |

**A2 — risposta dell'utente, 2026-12-12T03:18:12Z: «Approvo»** agli otto testi
della tabella, in en, it, de, fr, es (en e it mostrati in chat, de/fr/es
in questa tabella).

«From Apple Health», «From a file» e il loro sottotitolo, «Connect with
Strava», «Connected as …», «Disconnect» esistono già e non cambiano. La
frase su Apple Health è stata confrontata con l'informativa
(`about/content/en.ts`, «Apple Health and Health Connect»): ogni lettura
lì parte da un gesto dell'utente, quindi la frase dice «can … when you ask
it to» e non «reads». I testi dei due passi per Strava (accendere Apple
Health dentro Strava) si scrivono dopo la prova sul telefono.

## Parte A — esito (2026-12-12)

PR #2296 (`feat/TASK-607-a-apps-devices`, `977545b2`), in main come
`3a7ec025`. Nove file: `profile/SettingsPage.tsx` (una riga),
`settings/AppsDevicesSetting.tsx`, `settings/AppsDevicesPage.tsx`, le loro
due prove, `i18n/{it,de,es,fr}.ts`. Dietro `APPS_DEVICES_ON = false`: spenta,
la riga è `<StravaSetting />` e basta (una prova confronta i due alberi).
Nessun modulo nativo, impronta ferma, nessun server.

Scelte tecniche, decise dall'agente su delega dell'utente:

- la pagina riusa `StravaSetting` e `AddPastActivity` (`healthAtOnce`,
  `fileAtOnce`) senza modificarli; «From Apple Health» segue
  `healthRoutes()`, nessun interruttore suo;
- dentro la pagina `InSettingsGroup` torna `false`: Strava è un gruppo suo;
- su Android la riga non ha la sottoriga (nomina Apple Health) e la pagina
  mostra solo Strava e il file;
- l'icona della riga è `postLinks`, già esistente: nessun asset nuovo;
- usati 7 degli 8 testi approvati: «MuW is on your watch.» aspetta un modo
  di sapere se l'app dell'orologio è installata (serve un modulo nativo: al
  taglio nativo).

**Cosa resta.**

1. Una guardata sul simulatore prima dell'accensione (turno dal
   Coordinatore).
2. L'accensione: PR di una riga (`APPS_DEVICES_ON = true`) più il conteggio
   dei bottoni in `SettingsPage.test.tsx`, dopo TASK-608 (che ha il turno su
   `SettingsPage.tsx`), col sì dell'utente dato al Coordinatore; poi OTA.
3. La prova dell'utente sul telefono: un'attività di Strava arriva in Apple
   Health con la traccia? Se sì, i due passi «Strava → Apple Health» nella
   voce Strava (testi nuovi, da approvare in 5 lingue **scritte in chat**);
   se no, la voce dice di usare il file.
4. «MuW is on your watch.» al taglio nativo.

## L'accensione (2026-12-12 → 2026-12-16)

- 2026-12-12: guardata sul simulatore (`out/TASK-607/sim/1-4`); l'utente,
  al Coordinatore: «Sì, uniformalo» (accendere, con «Strava» titolo come
  «Apple Health» e «Apple Watch»).
- PR #2305 (`feat/TASK-607-a-switch-on`): `APPS_DEVICES_ON = true`; in
  `AppsDevicesPage.tsx` Strava ha un titolo «Strava» (il nome, non
  tradotto, come «STRAVA» di prima) e le sue righe in una card
  (`settingsGroupFace` + `InSettingsGroup`), `StravaSetting.tsx` non
  toccato; `SettingsPage.test.tsx` 19 → 20 bottoni. La CI rossa del job
  mobile (due prove di `__tests__/AppStrava.test.tsx` cercavano Strava
  nelle Impostazioni) sistemata il 2026-12-16: le prove aprono la pagina e
  provano le stesse cose. Foto del titolo nuovo: `out/TASK-607/sim/5-6`.
- In main come `180ba50f`; OTA 44 dal Coordinatore il 2026-12-16 (iOS
  `8abaeb92`, Android `3e94d1b9`), col sì dell'utente.
- Nota: su un'API senza Strava la sottoriga dice comunque «Connect
  Strava…» (in produzione Strava c'è).

**Cosa resta**: la prova dell'utente sul telefono (un'attività di Strava
arriva in Apple Health con la traccia?) e poi i due passi «Strava → Apple
Health» o «usa il file» (testi nuovi, in 5 lingue in chat); «MuW is on
your watch.» al taglio nativo.

## Criteri di accettazione (parte 0)

- [ ] Risposte dell'utente ad A1–A3 e B1–B5, scritte qui con l'ora.
- [ ] I quattro punti «non ancora verificato» di §4 letti sulle fonti di
      Strava e scritti qui.
- [x] ADR-0472 da «Proposta» ad «Accettata» (2026-12-12).
- [ ] Lista dei file di A al Coordinatore per il turno su
      `SettingsPage.tsx`; lista dei file di B prima di ogni codice.

## File toccati (parte 0)

```
docs/tasks/TASK-607.md
docs/DECISIONS.md   (ADR-0472 e la sua riga nell'indice)
docs/UI.md          (la voce «Apps and devices», dopo il merge di A)
```

## Fuori scope

- Garmin, Coros, Suunto, Polar, Komoot (TASK-598 E, dopo la società).
- La condivisione di un file da un'altra app verso MuW (TASK-598 C).
- Health Connect su Android (TASK-598 D, TASK-321 C).
- Tutto ciò che riguarda mandare a Strava (TASK-547, ADR-0156).

## Fonti (lette il 2026-12-12)

- Strava API Policy — `https://www.strava.com/legal/api_policy`
- Strava API Agreement — `https://www.strava.com/legal/api`
- Strava, «API Agreement Update: How Data Appears on 3rd Party Apps» —
  `https://support.strava.com/en-us/articles/15401608-api-agreement-update-how-data-appears-on-3rd-party-apps`

## Prova sul telefono (2026-12-22)

L'utente ha registrato un'attività con Strava e l'ha cercata in Apple
Salute: arriva **con la mappa** («Sì, con la mappa»). Quindi nella pagina
«Apps and devices» la voce Strava spiega i due passi (B7). Testi proposti
all'utente lo stesso giorno, nelle cinque lingue, e **approvati** («Sì, approvo», 2026-12-22):

| | EN | IT | DE | FR | ES |
|---|---|---|---|---|---|
| titolo | Bring your Strava activities to MuW | Porta in MuW le tue attività di Strava | Deine Strava-Aktivitäten in MuW holen | Importe tes activités Strava dans MuW | Trae a MuW tus actividades de Strava |
| passo 1 | 1. In Strava, turn on Apple Health in the settings. | 1. In Strava, attiva Apple Salute nelle impostazioni. | 1. Aktiviere in Strava Apple Health in den Einstellungen. | 1. Dans Strava, active Apple Santé dans les réglages. | 1. En Strava, activa Apple Salud en los ajustes. |
| passo 2 | 2. In MuW, open «Add past activity», then «From Apple Health». | 2. In MuW, apri «Aggiungi un'attività passata», poi «Da Apple Salute». | 2. Öffne in MuW «Frühere Aktivität hinzufügen», dann «Aus Apple Health». | 2. Dans MuW, ouvre «Ajouter une activité passée», puis «Depuis Apple Santé». | 2. En MuW, abre «Añadir una actividad pasada» y luego «De Apple Salud». |

**PR di chiusura (2026-12-22)**: #2447, in `main` con `6152b249` (CI
verde, unita dal Coordinatore). Titolo e due passi in un blocco dentro la
voce di Strava di `settings/AppsDevicesPage.tsx`, solo su iPhone e solo
dove c'è «From Apple Health» (`ios && routes !== null`: il passo 2 nomina
quel pulsante); tre chiavi in `i18n/{it,de,fr,es}.ts`, blocco «TASK-607
closing». Prove in `AppsDevicesPage.test.tsx`: i passi stanno nella voce
di Strava e in nessun'altra, assenti su Android, senza lettore di Salute e
senza Strava sull'API. Nessun interruttore (tre righe di testo approvato,
deciso col Coordinatore). Non visto nel simulatore.

**Resta**: l'OTA (Coordinatore, col sì dell'utente), uno sguardo
dell'utente sul telefono (i due passi sotto la riga di Strava), poi la
riga in `archive/COMPLETATI.md`. «MuW is on your watch.» resta fuori da
questo task fino a un modo nativo di sapere se l'app dell'orologio c'è.
