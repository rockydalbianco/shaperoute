# TASK-537 — Gruppi, chat e attrezzatura nell'app

**Stato**: Done · 2026-12-04 · A #1897, B #1904, C #1913 (testi di B e C
approvati dall'utente sulle schermate); restano l'OTA (Coordinatore) e la
prova sul telefono
**Fase**: 5 · **Filone**: Gruppi (gruppo D delle «Migliorie 12-03»)
**Branch**: parte 0 `docs/TASK-537-part-0` (senza PR: la raccoglie il
Coordinatore); codice `feat/TASK-537-a-...`, `feat/TASK-537-b-...`,
`feat/TASK-537-c-...`, una PR per parte, da `origin/main`
**ADR**: nessuno per ora (scelte tecniche piccole, registrate qui sotto);
un numero dal Coordinatore se ne serve uno
**Dipende da**: TASK-543 (ADR-0429, in `main`: `may_cancel`, foto della chat
agli indirizzi; il passo 36 sul server non è ancora fatto), TASK-495
(gruppi e chat, ADR-0402), TASK-486 (attrezzatura, ADR-0393), TASK-510 D
(icone a tratto di gruppi e sport)
**Si incrocia con**: TASK-539 (date e testi: «Fri, 4 Dec» in inglese è
suo), TASK-523 (stile), TASK-540 (coerenza UI)

## Obiettivo

L'utente il 2026-12-03 ha approvato le «Migliorie 12-03»
(`out/prova-app-2026-12-03/PROPOSTE.md`, gruppo D: O13 parte app, O14, O15,
O19, U4, U5, U6). Alla fine:

1. la pagina di un gruppo scarica solo quello che mostra e non si ricarica
   tutta a ogni tocco; la pagina di un'uscita non scarica il gruppo per un
   sì/no (`may_cancel`, con ripiego per il server di oggi);
2. con la chat di un gruppo aperta non compare un banner per ogni
   messaggio, «letto» parte raggruppato, scrivere non ridisegna le bolle;
3. le foto del gruppo e del profilo partono a 512 px, JPEG 0,7;
4. l'attrezzatura si legge una volta e si condivide tra i menu;
5. i moduli «Nuova uscita» e «Nuovo gruppo» dicono cosa manca, usano le
   icone a tratto, un calendario del mese, e la tastiera non copre i campi;
6. la pagina del gruppo ha in cima solo «Chat» e «Invita» (scelta U6).

**Vincolo**: solo app, va con un OTA: impronta iOS `5e1b5ce5` invariata,
nessuna dipendenza nuova (`expo-image-manipulator` c'è già). Funziona col
server di oggi e con quello dopo il passo 36.

## Contesto da leggere

- `out/prova-app-2026-12-03/PROPOSTE.md` (checkout principale) punti O13,
  O14, O15, O19, U4, U5, U6; schermate `shots/s13`–`s17`
- `out/TASK-537/PARTE-0.md` (nel worktree della sessione; copia nelle note
  condivise): cosa c'è oggi su `main`, con le righe
- `docs/GRUPPI.md` §5 (pagina del gruppo), §6 (uscite), §15 (chat)
- `docs/tasks/TASK-543.md` (branch `docs/TASK-543-part-0`): i campi nuovi

## Scelte dell'utente (2026-12-03)

- **U6** — «Proposta»: in cima alla pagina del gruppo solo «Chat» e
  «Invita»; «Silenzia», «Modifica» e «Richieste» in un menu «⋯»; «Esci dal
  gruppo» ed «Elimina il gruppo» in fondo alla pagina. All'admin con altri
  membri «Esci» chiede prima di nominare un nuovo admin (apre l'elenco dei
  membri con «Make admin»); all'admin rimasto solo l'avviso dice che il
  gruppo verrà eliminato.
  Server verificato: con altri membri `leave` risponde 422 «Pass the admin
  role…» (`groups.py:1020-1038`); da solo il gruppo viene cancellato. Nessuna
  modifica server.
- **U4** — «Calendario del mese»: toccando la data si apre un calendario del
  mese fatto in casa, nello stile dei calendari dell'app, frecce per i mesi,
  giorni passati spenti; −/+ restano per l'ora.
- **Un solo «⋯»** (deciso con il Coordinatore il 2026-12-03, da mostrare
  all'utente nelle foto di B perché si vede): il «…» che oggi serve solo a
  «Segnala» diventa il menu «⋯» della pagina, con «Silenzia», «Modifica»,
  «Richieste» e «Segnala» come ultima voce (chi non è admin). Le richieste
  in attesa si vedono come numero sul «⋯». `GroupReport.tsx` riceve una
  prop facoltativa (`opened`/`onClosed`) e non cambia per chi lo usa oggi.
- Testi nuovi (righe «manca: …», avvisi dell'admin, segnaposto per sport,
  voci del menu): proposti all'utente con le schermate, prima del merge.

## Scelte tecniche (decise dall'agente su delega dell'utente)

- Banner della chat: un piccolo modulo nuovo sa quale chat di gruppo è
  aperta; `shownWhileOpen` tace un `group_message` di quel gruppo (gli altri
  gruppi restano visibili).
- «Letto» raggruppato: un solo `PUT read` (+ `recount`) per raffica di
  messaggi, con attesa breve, invece di uno per messaggio.
- Bolle `memo` e `renderItem` stabile; la casella di testo in un componente
  suo, così una lettera non ridisegna la lista.
- Foto: `pickPhoto` riduce a 512 px di lato, JPEG 0,7, con
  `expo-image-manipulator`, per gruppo e profilo.
- Attrezzatura: un deposito condiviso per sessione (una lettura, chi apre
  dopo legge da lì), invalidato a ogni modifica dell'attrezzatura.
- Pagina del gruppo: `limit` sugli endpoint (5 membri, 3 post), aggiornamenti
  locali dopo «Silenzia», «Entra», nuova uscita; elenco membri in `FlatList`.
- Uscita: `may_cancel` dalla risposta; se manca (server di oggi), la lettura
  del gruppo come oggi.

## Parti

- **0** — documenti e domande (fatta il 2026-12-03).
- **A** — O14 + O15 + O19: chat, foto, attrezzatura. Nessun testo nuovo.
- **B** — O13 + U6: pagina del gruppo e uscita. Testi nuovi.
- **C** — U4 + U5: moduli «Nuova uscita» e «Nuovo gruppo». Testi nuovi.

Ogni parte: lista dei file al Coordinatore e suo via prima del codice;
test dei file toccati + `tsc`; schermate prima/dopo nel simulatore col turno
del Coordinatore per B e C.

## File toccati (lista da confermare col Coordinatore)

- A: `apps/mobile/src/groups/GroupChat.tsx`, `GroupChat.test.tsx`,
  `groups/groupChatReading.ts` (+ test), `notifications/pushDevice.ts`
  (+ test), `profile/pickPhoto.ts` (+ test nuovo), `gear/GearPicker.tsx`,
  `GearPicker.test.tsx`, `gear/GearSetting.tsx`, `gear/GearFromBell.tsx`
  (invalidano il deposito); nuovi: `groups/GroupChatComposer.tsx`,
  `groups/openGroupChat.ts`, `gear/gearStore.ts` (+ test)
- B: `groups/GroupPage.tsx` (+ test), `groups/groupsApi.ts` (+ test),
  `groups/GroupMembers.tsx` (+ test), `groups/GroupSubPage.tsx`,
  `groupRuns/GroupRunPage.tsx` (+ test), `groups/GroupReport.tsx` (sì del
  Coordinatore 12-03), `i18n/{it,de,fr,es}.ts`; nuovi: `groups/GroupMenu.tsx`
  (+ test), `groups/GroupActivity.tsx` («Vedi tutta l'attività»)
- C: `groupRuns/GroupRunForm.tsx` (+ test), `groupRuns/dayTime.ts` (+ test),
  `groups/GroupForm.tsx` (+ test), `i18n/{it,de,fr,es}.ts`; nuovo:
  `groupRuns/DayCalendar.tsx` (+ test)
- docs (branch di chiusura): `docs/tasks/TASK-537.md`, `docs/GRUPPI.md` §5

## Criteri di accettazione

- [x] Con la chat di un gruppo aperta nessun banner per i messaggi di quel
      gruppo; un messaggio di un altro gruppo resta visibile (test).
- [x] Una raffica di messaggi fa un solo `PUT read` (test).
- [x] La foto scelta per gruppo e profilo è ridotta a 512 px, JPEG 0,7 (test).
- [x] Due menu dell'attrezzatura aperti di seguito fanno una sola lettura
      di `/me/gear`; dopo una modifica la lettura riparte (test).
- [x] La pagina del gruppo chiede 5 membri e 3 post; «Silenzia» non rilegge
      il gruppo (test); membri in `FlatList`.
- [x] La pagina di un'uscita con `may_cancel` non legge il gruppo; senza,
      lo legge come oggi (test).
- [x] U6 come scelto dall'utente, con le schermate prima/dopo.
- [x] «Nuova uscita»: icona a tratto, segnaposto per sport, calendario del
      mese, riga sotto «Pubblica» spento con quello che manca; «Nuovo
      gruppo»: stessa riga sotto «Crea», «Città» sopra la tastiera.
- [x] Testi nuovi approvati dall'utente; impronta iOS `5e1b5ce5`.

## Esito

Fatto il 2026-12-04. A (#1897): niente banner per la chat aperta, «letto»
raggruppato, bolle `memo`, foto a 512 px JPEG 0,7, attrezzatura letta una
volta (`gearStore.ts`). B (#1904): pagina del gruppo con «Chat» e «Invita»
in cima, un solo «⋯», «Esci» ed «Elimina» in fondo, uscita dell'admin con
nuovo admin, 5 membri e 3 post, `may_cancel` nella pagina dell'uscita.
C (#1913): icone a tratto, segnaposto della meta per sport, calendario del
mese (`DayCalendar.tsx`, `onDay`/`dayOpen` in `dayTime.ts`), riga «Da
completare» in «Nuova uscita» e «Nuovo gruppo» (`missingFields` in
`GroupForm.tsx`), `KeyboardAvoidingView` nei due moduli. Schermate in
`out/TASK-537/b/shots` e `out/TASK-537/c/shots` (checkout principale).
Impronta iOS `5e1b5ce5` invariata, nessuna dipendenza nuova.

**Resta**: l'OTA dopo i merge (Coordinatore) e la prova sul telefono
dell'utente. La data «Sat, 12 Dec» in inglese nel modulo dell'uscita è di
TASK-539 (gruppo F, U1/U2).
