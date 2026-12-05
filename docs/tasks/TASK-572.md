# TASK-572 — Code d'invio di palestra, vasca e stretching

**Stato**: In corso · parte 0 (sola lettura) · 2026-12-05
**Fase**: 5 · **Filone**: Allenamento · **Branch**: `docs/TASK-572-part-0`
(parte 0), poi un branch per parte
**Origine**: scansione 2026-12-05 pomeriggio, gruppo 2
(`out/scan-2026-12-05/PROPOSTE.md`); «Sì, tutti e 7» dell'utente alle 12:12Z.

## Obiettivo

Un allenamento in palestra, una nuotata in vasca o una sessione di
stretching (e yoga) salvati sul telefono arrivano al server anche quando un
altro elemento della stessa coda non ci arriva. Alla fine nessuna coda resta
ferma per sempre per colpa di un solo elemento, e gli elementi rifiutati non
impediscono più di salvarne di nuovi.

## Cosa c'è oggi (letto su `origin/main` `b4980985`)

Tre code quasi identiche, ognuna in due file:

| Coda | File su telefono | Modulo | Hook |
|---|---|---|---|
| Palestra | `gym-outbox.json` | `gym/gymOutbox.ts` (110 righe) | `gym/useGymOutbox.ts` (179) |
| Vasca | `pool-outbox.json` | `pool/poolOutbox.ts` (110) | `pool/usePoolOutbox.ts` (180) |
| Stretching e yoga | `stretch-outbox.json` | `stretchSport/stretchOutbox.ts` (150) | `stretchSport/useStretchOutbox.ts` (120) |

I tre moduli sono la stessa cosa con nomi diversi (`keep…Waiting`,
`stop…Waiting`, `refuse…Waiting`, `…ToSend`, `forget…Of`, `load…Outbox`,
massimo 20 per account). Cambiano solo il controllo di forma del file e due
campi della palestra (`drawing`, `show`); la vasca ha `drawing`; lo stretching
ha in più `stretchRequest()`.

Dalla #2077 (TASK-569 C, `c994731a`) i tre hook fanno un giro alla volta con
`api/oneRoundAtATime.ts`: la 572 parte da lì e non lo cambia.

### Difetto 1 — un elemento rifiutato in modo inatteso blocca la coda (verificato)

Nel giro dei tre hook (`useGymOutbox.ts:66-108`, `usePoolOutbox.ts:74-100`,
`useStretchOutbox.ts:60-82`) ogni risposta che non sia `ok` né
`api_error` con `invalid_request`/`http_error` fa `break`:

- `bad_answer` (un 500 su quel solo elemento, o una risposta 2xx che l'app
  non riconosce);
- ogni altro `api_error` (`too_many_requests`, `session_expired`, codici nuovi).

L'elemento resta primo nel file e a ogni giro si ferma di nuovo lì: nessun
elemento dopo di lui parte più, e l'utente non lo sa. In palestra c'è un
secondo `break` dopo l'invio riuscito, se «Show exercises» spento
(`showGymExercises`) torna `unreachable` o `bad_answer` (`useGymOutbox.ts:77-88`).

La coda delle corse l'ha già risolto nella TASK-252
(`activities/activitiesDoor.ts:241-255` e `:345-428`): salta l'elemento
che il server non prende adesso e passa al successivo; si ferma solo senza
rete o con `too_many_requests` (`restWaits`), a sessione scaduta
(`sessionEnded`), o dopo `MAX_REFUSED_IN_A_ROW = 2` errori del server
(`bad_answer` ≥ 500) di fila; il conteggio riparte a ogni invio riuscito.

### Difetto 2 — i rifiutati contano nel massimo di 20 (verificato)

`keep…Waiting` conta tutti gli elementi dell'account, anche quelli con
`refused`. Un elemento rifiutato non esce mai dal file (lo toglie solo
`forget…Of` al cambio di account). Dopo 20 rifiuti nessun allenamento nuovo
entra in coda: «Save» torna `"full"`. Le corse fanno lo stesso
(`activities/outbox.ts:102`), ma lì i rifiutati si vedono in «My activities»;
per palestra, vasca e stretching non si vedono da nessuna parte.

### Chi legge questi file (non cambiano)

`gear/gearOut.ts`, `activities/sleepOut.ts`, `trainingmode/useWeekBody.ts`,
`gym/weekDone.ts`, `gym/useExerciseHistory.ts` leggono `loadGymOutbox` /
`loadPoolOutbox`; `account/phoneOwners.ts` chiama i tre `forget…Of`. I nomi
esportati restano gli stessi: nessuno di questi file si tocca.

## Proposta, per parti

Due parti di app, tutte e due dietro OTA, nessuna migrazione, nessun
cambio del server né di quello che l'utente vede (se la domanda 1 resta
sulla proposta).

### A — Un solo modulo per i file in attesa (A, taglia S)

File nuovo `storage/waitingList.ts`: `waitingList<T>(file, isT, max)` dà
`load`, `keep` (una volta per chiave e account), `stop`, `refuse`, `toSend`,
`forgetOf`, tutti per `owner` + `key`, su `keptList` (ADR-0446, salvataggio
sicuro della TASK-566). Dentro c'è già la regola del difetto 2: **il massimo
conta solo gli elementi non rifiutati** (vedi domanda 2).

`gymOutbox.ts`, `poolOutbox.ts`, `stretchOutbox.ts` diventano involucri
sottili: tengono nome del file, tipo, controllo di forma e i nomi esportati
di oggi, e delegano a `waitingList`. `stretchRequest()` resta dov'è.

Test: `storage/waitingList.test.ts` (nuovo) — una volta per chiave, il
massimo per account, i rifiutati fuori dal massimo e fuori da `toSend`,
`forgetOf` lascia gli altri account. I test dei tre moduli che esistono
(`stretchOutbox.test.ts`) restano verdi senza cambiarli.

### B — Un solo giro d'invio con la regola della TASK-252 (A, taglia M)

File nuovo `api/sendWaitingRound.ts`: `sendWaitingRound(items, sendOne,
handlers)` fa il giro di una coda:

- `ok` → `handlers.sent(item)` (che può a sua volta tornare un esito: la
  palestra ci manda «Show exercises»); poi l'elemento esce e il conteggio
  di fila riparte;
- `api_error` `invalid_request` / `http_error` → `refuse` (come oggi);
- senza rete o `too_many_requests` → il giro si ferma, tutti aspettano;
- sessione scaduta → il giro si ferma (come oggi: nessun `endSession`,
  vedi «Fuori dallo scope»);
- ogni altro esito → l'elemento resta e aspetta il prossimo giro, **il giro
  passa al successivo**; dopo 2 errori del server (`bad_answer` ≥ 500) di
  fila si ferma.

Le funzioni `restWaits` e `serverFailed` di `activitiesDoor.ts` si
ricopiano nel modulo nuovo (le corse non si toccano: `activitiesDoor.ts`
non è in questo task).

I tre hook tengono `oneRoundAtATime`, il `refresh` finale, i disegni e il
sonno della palestra, e chiamano `sendWaitingRound` al posto del `for`.

Test (uno per hook, nei file che esistono): «un elemento che il server
rifiuta con un 500 non blocca quelli dopo»; «due 500 di fila fermano il
giro»; «senza rete il giro si ferma al primo». Più
`api/sendWaitingRound.test.ts` (nuovo) per la regola da sola.

## File per parte

**A**
```
apps/mobile/src/storage/waitingList.ts            (nuovo)
apps/mobile/src/storage/waitingList.test.ts       (nuovo)
apps/mobile/src/gym/gymOutbox.ts
apps/mobile/src/pool/poolOutbox.ts
apps/mobile/src/stretchSport/stretchOutbox.ts
```

**B**
```
apps/mobile/src/api/sendWaitingRound.ts           (nuovo)
apps/mobile/src/api/sendWaitingRound.test.ts      (nuovo)
apps/mobile/src/gym/useGymOutbox.ts
apps/mobile/src/gym/useGymOutbox.test.tsx
apps/mobile/src/pool/usePoolOutbox.ts
apps/mobile/src/pool/usePoolOutbox.test.tsx
apps/mobile/src/stretchSport/useStretchOutbox.ts
apps/mobile/src/stretchSport/useStretchOutbox.test.tsx
```

**Chiusura (docs, nel lotto del giorno)**: `docs/tasks/TASK-572.md`,
`docs/STATUS.md`, `docs/archive/COMPLETATI.md`, `docs/DECISIONS.md`.

### File condivisi con altri task (controllato il 2026-12-05 su `b4980985`)

- **TASK-560** (`gym/`): Done, A #2022 e B #2043 in `main`; tocca
  `gym/runDay.ts`, `planUnits.ts`, `RunnerStep.tsx`, `RunDayEditor.tsx`.
  Nessun file in comune.
- **TASK-466 EC** (`stretchSport/`): `feat/TASK-466-ec-routine-profile` è già
  in `main`; nessuna PR aperta tocca `stretchSport/`. Nessun file in comune.
- **TASK-569**: C #2077 in `main` (la base della 572); E #2107 in `main`
  (`groups/`, `yoga/classes/`): nessun file in comune.
- Nessuna PR aperta tocca `gym/`, `pool/`, `stretchSport/`,
  `oneRoundAtATime.ts`, `keptList.ts` o `phoneOwners.ts`.

A e B non si toccano: possono andare in parallelo, o B dopo A senza attese.

## Fuori dallo scope (da segnalare, non da fare qui)

- **Sessione scaduta** nelle tre code: oggi il giro si ferma e basta; le
  corse chiamano anche `endSession`. Lasciato com'è.
- **`ski/useSkiDayOutbox.ts` e `strava/stravaOutbox.ts`**: code con forma
  diversa, non lette in questa scansione.
- **Le corse** (`activitiesDoor.ts`) potrebbero usare `sendWaitingRound`
  anche loro: un altro task, se il Coordinatore lo vuole.

## Domande per l'utente (una alla volta)

1. **Un allenamento che il server rifiuta per sempre: l'utente lo vede?**
   Oggi resta solo sul telefono, senza avviso (le corse invece lo mostrano in
   «My activities»). **Proposta**: in questo task niente di nuovo da vedere,
   si sblocca solo la coda; un avviso «un allenamento non è stato salvato»
   resta un'idea per un task a parte.
   **Risposta dell'utente (2026-12-05, 13:15Z)**: «Sì, come oggi».
2. **I rifiutati restano nel file per sempre?** **Proposta**: sì, non si
   cancella nulla; escono solo dal conto del massimo di 20. Sono pochi
   (succede solo con un 422 o un 409) e piccoli.
   **Risposta dell'utente (2026-12-05, 13:35Z)**: «Sì, restano».

## ADR

**ADR-0449** (numero dal Coordinatore): la coda d'invio di ogni sport usa
un modulo comune per il file e uno per il giro, con la regola della
TASK-252. Voce intera in `DECISIONS.md`, solo sul ramo docs; le PR di codice
non toccano `DECISIONS.md`.

## Criteri di accettazione

- [ ] Un elemento con un 500 non ferma gli elementi dopo di lui, nelle tre
      code (test deterministici).
- [ ] Due errori del server di fila fermano il giro; senza rete il giro si
      ferma al primo elemento.
- [ ] Gli elementi rifiutati non contano nel massimo di 20 e non si
      rimandano.
- [ ] I nomi esportati di `gymOutbox.ts`, `poolOutbox.ts`, `stretchOutbox.ts`
      restano gli stessi; i file che li leggono non cambiano.
- [ ] `oneRoundAtATime` resta nei tre hook; i test della TASK-569 restano verdi.
- [ ] Nessun cambio di quello che l'utente vede (salvo risposta diversa alla
      domanda 1).

## Registro

- **2026-12-05**: assegnato dal Coordinatore (fork 4). Prima sessione
  archiviata senza consegna; ripresa su «Sì, riaprila» dell'utente. Parte 0
  scritta su `origin/main` `b4980985`: difetti 1 e 2 verificati, piano in
  due parti (A file, B giro), nessun file in comune con 560, 466 EC, 569.
  Nessun codice prima del via del Coordinatore.
- **2026-12-05**: il Coordinatore approva le liste A e B così come sono
  scritte, due PR separate, e dà ADR-0449 (scritto sul ramo docs). Il via al
  codice arriva dopo le due risposte dell'utente. Controlli locali: solo i
  test toccati con `--maxWorkers=2` e un `tsc`.
- **2026-12-05**: parte A #2122 in `main` (`bfcde803`). Parte B presa dalla
  sessione `local_70530049` (sostituisce la 569); via del Coordinatore al
  «A in main». B = #2129 (`feat/TASK-572-b-send-round`, `ab80f9a4`):
  `api/sendWaitingRound.ts` con la regola della TASK-252 (copiate
  `restWaits`, `serverFailed`, massimo 2 di fila; `sessionEnded` da
  `account/messages.ts`); i tre hook lo chiamano al posto del `for`. In
  palestra lo spegnimento di «Show exercises» fa parte dell'invio di un
  allenamento: se fallisce (`unreachable`/`bad_answer`) quell'allenamento
  aspetta e il giro passa al successivo. Test: 7 dei nuovi test degli hook
  falliscono sui vecchi hook. Resta: merge, OTA (Coordinatore), chiusura nel
  lotto docs.
