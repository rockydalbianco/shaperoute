# TASK-571 — Difetti nelle pagine nuove dell'allenamento e dell'attrezzatura

**Stato**: Done · 2026-12-07 · A #2134, B #2141, C #2176, D1 #2178, D2 #2182
**Fase**: 5 · **Filone**: Allenamento · **Branch**: `docs/TASK-571-part-0`
(parte 0, senza PR), poi un branch per parte
**Origine**: scansione 2026-12-05 pomeriggio, gruppo 1
(`out/scan-2026-12-05/PROPOSTE.md` nel checkout principale, dettagli in
`lettura/app-features.md` punti 1, 3, 6, 8, 9, 10); «Sì, tutti e 7»
dell'utente alle 12:12Z.
**ADR**: nessuna prevista (correzioni di difetti; le unità del Coach
seguono la scelta già fatta da TASK-539 C, `gym/planUnits.ts`). Se il
Coordinatore ne vuole una, dà lui il numero.

## Obiettivo

Sei difetti piccoli delle pagine nuove (attrezzatura, Yoga e Stretching
«Oggi», «Oggi» delle uscite, consigli del Coach, plurali delle routine)
non ci sono più: niente doppioni, niente numeri nell'unità sbagliata,
pagine «Oggi» aggiornate. Solo app, tutto dietro OTA, nessuna migrazione,
niente server.

## Cosa c'è oggi (letto su `origin/main` `32c2f852`)

### 1. Attrezzatura: un secondo «Save» dopo un errore della foto crea un doppione (media, verificato)

`apps/mobile/src/gear/GearEditor.tsx:264-298` (`save`). Per un oggetto
nuovo (`item === null`) chiama `addGear`; se poi `saveGearPhoto` fallisce
mostra l'errore e resta aperto (`:292-295`), ma l'`id` appena creato non è
tenuto da nessuna parte e `item` resta `null`: il secondo «Save» richiama
`addGear` e nella lista ci sono due oggetti uguali (uno senza foto).
`onSaved` non parte, quindi chi chiude l'editor con la «‹» (`:335`,
`onClose`) non vede nemmeno il primo finché non riapre la pagina
(`GearPage.tsx:118-128`: solo `onSaved` chiama `onChanged`). L'opzione
`key` delle chiamate è la chiave dell'API, non una chiave di idempotenza.

### 2. Attrezzatura: il mese d'acquisto confrontato col giorno UTC (bassa, verificato)

`GearEditor.tsx:155`: `if (first > today.toISOString().slice(0, 10))`.
In Italia il 1° del mese fra le 00:00 e l'01:00 (le 02:00 d'estate) il mese
corrente è rifiutato come futuro («Write the month (1 to 12) and the year it
was bought.»); a ovest di UTC l'ultima sera del mese passa il mese dopo.
Il giorno del telefono c'è già: `gym/program.ts:53` `isoDate(date)`.

### 3. Yoga e Stretching «Oggi» non si aggiornano (media, verificato)

- `stretch/useStretchWeek.ts:105-132`: l'effetto dipende da
  `[apiUrl, token, today, fetchFn, activity]`; non chiede di nuovo la
  settimana quando cambiano le attività dell'account.
- `today` è fissato all'apertura: `yoga/YogaToday.tsx:68` e
  `stretch/StretchHome.tsx:211` (`useState(() => now ?? new Date())`).
- Le pagine dei tab restano montate (`tabs/PageSlot.tsx`) e la sessione
  gira in `StretchSessionHost`, sopra i tab: finita la sessione, la
  striscia della settimana e «Last session» restano come prima finché
  l'app non riparte. Lasciata aperta di notte, la pagina tiene la settimana
  di ieri (il lunedì, i giorni della settimana scorsa) e chiama «Today» la
  sessione di ieri.
- La sessione arriva al server da `stretchSport/useStretchOutbox.ts`, che
  dopo l'invio chiama `refresh()` di `useActivitiesDoor`: il `total` delle
  attività cambia. `useSportOutings` e `useMatches` già ascoltano quel
  `total`; `useStretchWeek` no. Basta ascoltarlo: la coda dello stretching
  (TASK-572, #2122) non si tocca.

### 4. «Oggi» delle uscite mostra per un attimo lo sport di prima (bassa, verificato)

`sportmode/useSportOutings.ts:28-43`: `outings` non torna a `null` quando
cambia `activity` o l'account; `App.tsx:2517` rende `<OutingsToday
activity={outingsActivity}>` senza `key`. Passando da surf a vela (o da
fondo a scialpinismo) nelle Impostazioni, «Oggi» mostra l'ultima uscita, la
stagione e i record dello sport di prima sotto il titolo nuovo finché
l'API risponde (senza rete: fino all'errore). `match/useMatches.ts` ha lo
stesso schema ma `match/` è di TASK-552: resta fuori (vedi «Fuori scope»).

### 5. Consigli del Coach sempre in kg e km (media, verificato)

- `coach/nextTime.ts:87-93`: `t("Next time: {exercise} {kg} kg", …)`,
  mostrato in `gym/GymEnd.tsx` sotto le serie che `GymEndSummary` scrive
  già in lb con «Miles» nelle Impostazioni.
- `coach/tipText.ts:72-90` (P1, P2: `"{exercise}: {kg} kg"` e «You did all
  your reps at {old} kg…») e `:141` (C1: `"Keep {km} km this week"`),
  letti da `coach/TipCard.tsx` e `trainingmode/TrainingCoachRow.tsx`.
- TASK-539 C (#1970) ha portato piani e allenamento alle unità delle
  Impostazioni con `gym/planUnits.ts` (`planWeight`, `planDistance`); questi
  testi sono rimasti fuori. I valori arrivano da `coach/rules.ts` in kg e
  in km interi (`rules.ts:569`), e non cambiano.

### 6. Plurale mancante: «1 min · 1 exercises» (bassa, verificato)

`t("{minutes} min · {count} exercises", …)` senza `tPlural` in
`stretch/RoutineEditor.tsx:139`, `stretch/MyRoutines.tsx:96`,
`feed/RoutinePostTile.tsx:19`, `stretch/routineVideo.ts:476`,
`stretch/CategoryPage.tsx:229`. Una routine fatta dall'utente parte da 0 e
1 esercizio, quindi «1 min · 1 exercises» si vede nell'editor, in «My
routines», nella tessera del Feed e nel video. Le chiavi `"{count}
exercise"` / `"{count} exercises"` ci sono già in tutte le tabelle (le usa
`gym/ExerciseList.tsx:67` con `tPlural`): nessun testo nuovo. La chiave
vecchia esce dalle tabelle (`i18n/tables.test.ts:152` vieta le chiavi non
usate).
Stessa classe, più rara: `explore/ExploreHero.tsx:165-178` «{count}
drawings in {cities} cities» con una città (o un disegno); qui servono
testi nuovi.

## Chi tiene questi file (2026-12-05, `gh pr list`, branch remoti, worktree)

- **PR aperte** (14): nessuna tocca i file sotto. La #2122 (TASK-572 A)
  tocca `stretchSport/stretchOutbox.ts`, che la 571 non tocca.
- **Branch remoti** (i 150 più recenti, diff contro `main`): nessuno tocca
  `gear/`, `stretch/`, `yoga/`, `coach/`, `sportmode/useSportOutings.ts`,
  `feed/RoutinePostTile.tsx`, `explore/ExploreHero.tsx`, `i18n/{it,de,fr,es}.ts`.
- **Task**: 486 (gear) Done 11-26; 531 (yoga) Done 12-05; 526 B
  (Stretching, `StretchHome.tsx`) Done 12-05 (#2096, #2105); 466 EC Done
  (#2019), a 466 resta solo la riga in `gym/GymEnd.tsx` dopo 511 B (qui
  `GymEnd.tsx` non si tocca); 540 tutte le parti in `main` (#1921–#1977).
  `match/` è di 552.
- **Condivisi in ogni caso**: `i18n/{it,de,fr,es}.ts` (parti C e D), file
  che molte PR toccano: prima della «pronta» si unisce `main`.

## Proposta, per parti

Quattro PR piccole, indipendenti fra loro salvo le tabelle i18n (C e D:
una dopo l'altra, o D unisce `main` dopo C).

### A — Attrezzatura: niente doppioni, mese del telefono (punti 1 e 2, taglia S)

- `save` tiene l'`id` creato (stato `created`) e i «Save» dopo usano
  `saveGear(created)`; l'errore della foto resta sulla pagina come oggi.
- Se un oggetto è stato creato, chiudere l'editor (la «‹» e
  `onRequestClose` del `Modal`) chiama `onSaved` invece di `onClose`: la
  lista lo mostra subito.
- `boughtOn` confronta con `isoDate(today)` di `gym/program.ts` (solo
  import).
- Nessun testo nuovo.

File:
```
apps/mobile/src/gear/GearEditor.tsx
apps/mobile/src/gear/GearEditorSave.test.tsx   (nuovo)
```

### B — Pagine «Oggi» aggiornate (punti 3 e 4, taglia S)

- `useStretchWeek` aggiunge `total` di `useActivitiesDoor()` alle
  dipendenze: finita una sessione (yoga o stretching) e arrivata al server,
  la settimana si rilegge.
- Nuovo `stretch/useOpenedDay.ts`: tiene il momento di apertura (la
  proposta non cambia sotto il dito, come oggi) e lo rinnova solo quando
  l'app torna in primo piano in un altro giorno del telefono (`AppState`
  «active» + `isoDate`). Lo usano `YogaToday.tsx` e `StretchHome.tsx` al
  posto di `useState(() => now ?? new Date())`; con `now` dato (i test)
  resta fermo.
- `useSportOutings` rimette `outings` a `null` quando cambiano sport o
  account (non quando cambia solo `total`, per non far lampeggiare la
  pagina a ogni attività salvata). `App.tsx` non si tocca.
- Nessun testo nuovo.

File:
```
apps/mobile/src/stretch/useStretchWeek.ts
apps/mobile/src/stretch/useStretchWeek.test.ts
apps/mobile/src/stretch/useOpenedDay.ts          (nuovo)
apps/mobile/src/stretch/useOpenedDay.test.ts     (nuovo)
apps/mobile/src/stretch/StretchHome.tsx
apps/mobile/src/yoga/YogaToday.tsx
apps/mobile/src/sportmode/useSportOutings.ts
apps/mobile/src/sportmode/useSportOutings.test.tsx (nuovo)
```
Se i test di `StretchHome*.test.tsx` o `YogaToday.test.tsx` devono
simulare `AppState`, si aggiungono alla lista prima del codice (lo dico al
Coordinatore).

### C — Consigli del Coach nelle unità delle Impostazioni (punto 5, taglia S–M)

- `nextTimeText` e `tipText` (P1, P2, C1) scrivono il peso con
  `planWeight(kg)` e la distanza con `planDistance(km * 1000)` di
  `gym/planUnits.ts`: «62.5 kg» / «137.8 lb», «32 km» / «19.9 mi».
- Chiavi nuove senza l'unità dentro: `"Next time: {exercise} {load}"`,
  `"{exercise}: {load}"`, `"You did all your reps at {old} twice in a row.
  Add weight and start again from {min} reps."`, `"Keep {distance} this
  week"`, tradotte dalle frasi di oggi togliendo solo l'unità; le quattro
  chiavi vecchie escono dalle tabelle. In chilometri il testo che si vede
  non cambia.
- `gym/GymEnd.tsx`, `TipCard.tsx`, `TrainingCoachRow.tsx` non cambiano.

File:
```
apps/mobile/src/coach/nextTime.ts
apps/mobile/src/coach/nextTime.test.ts
apps/mobile/src/coach/tipText.ts
apps/mobile/src/coach/tipText.test.ts
apps/mobile/src/i18n/it.ts
apps/mobile/src/i18n/de.ts
apps/mobile/src/i18n/fr.ts
apps/mobile/src/i18n/es.ts
```

### D — Plurali delle routine (punto 6, taglia S)

- D1: i cinque file scrivono `t("{minutes} min", …) + " · " +
  tPlural(count, "{count} exercise", "{count} exercises")` (chiavi già
  tradotte); la chiave `"{minutes} min · {count} exercises"` esce dalle
  quattro tabelle. Se `"{minutes} min"` manca in qualche tabella, la si
  aggiunge con la stessa parola di oggi.
- D2 (`explore/ExploreHero.tsx`): «1 city» e «1 drawing» con chiavi nuove
  per i casi a uno, dentro la frase che porta i numeri animati
  (`CountUp`). Testi nuovi nelle 4 lingue: si fanno solo col sì
  dell'utente ai testi; altrimenti D2 resta fuori.

File D1:
```
apps/mobile/src/stretch/RoutineEditor.tsx
apps/mobile/src/stretch/MyRoutines.tsx
apps/mobile/src/stretch/CategoryPage.tsx
apps/mobile/src/stretch/routineVideo.ts
apps/mobile/src/stretch/routineVideo.test.ts
apps/mobile/src/feed/RoutinePostTile.tsx
apps/mobile/src/stretch/RoutinePlural.test.tsx   (nuovo)
apps/mobile/src/i18n/it.ts
apps/mobile/src/i18n/de.ts
apps/mobile/src/i18n/fr.ts
apps/mobile/src/i18n/es.ts
```
File D2 (solo col sì ai testi):
```
apps/mobile/src/explore/ExploreHero.tsx
apps/mobile/src/explore/ExploreHero.test.tsx
apps/mobile/src/i18n/it.ts
apps/mobile/src/i18n/de.ts
apps/mobile/src/i18n/fr.ts
apps/mobile/src/i18n/es.ts
```

Ordine proposto: A → B → C → D1 (→ D2). A e B si possono fare in
parallelo; C e D1 toccano le stesse tabelle i18n.

## Scelte dell'agente (su delega dell'utente)

- Attrezzatura: tenere l'`id` creato invece di chiudere l'editor con
  l'errore della foto come avviso: chi ha scelto una foto la vuole, e la
  riprova è un «Save» in più.
- Giorno nuovo: un hook nuovo invece di un orologio che scatta: la pagina
  non cambia mentre la si guarda, solo al ritorno in primo piano.
- `useSportOutings`: azzerare solo al cambio di sport o account.
- Coach in lb/mi con la conversione esatta di `planWeight` (un decimale),
  come i piani e le serie della fine palestra: **da confermare
  dall'utente** (domanda 1 sotto).

## Domande all'utente (una per volta)

1. Coach con «Miles»: i consigli in lb e miglia, con lo stesso numero
   convertito che già si vede nelle serie e nei piani (62,5 kg → 137,8 lb).
   Proposta: sì.
2. (solo per D2) i testi a uno di Explore nelle 4 lingue.

## Criteri di accettazione

- [x] Nuova attrezzatura con foto che non si carica: un secondo «Save»
      lascia un solo oggetto; chiudendo l'editor l'oggetto è nella lista
      (test).
- [x] `boughtOn` accetta il mese corrente alle 00:30 del 1° in
      Europe/Rome e rifiuta il mese dopo l'ultima sera del mese in
      America/Los_Angeles (test con il fuso fissato).
- [x] Un cambio di `total` fa rileggere la settimana di Yoga e Stretching
      (test).
- [x] Tornando in primo piano in un altro giorno «Oggi» usa il giorno
      nuovo; nello stesso giorno resta fermo (test).
- [x] Cambiando sport, `useSportOutings` torna `outings: null` prima della
      risposta nuova (test).
- [x] Con unità «mi» i consigli P1, P2, C1 e «Next time» dicono lb e mi;
      con «km» il testo di oggi resta identico (test).
- [x] «1 exercise» al singolare nei cinque punti, nelle 5 lingue
      (francese: 0 e 1 al singolare) (test).
- [x] `i18n/tables.test.ts` verde (nessuna chiave mancante né avanzata).
- [x] CI verde per ogni PR; solo i file della lista della sua parte.

## Fuori scope

- `match/useMatches.ts` (stesso lampeggio di `useSportOutings`) e il
  «Today» delle partite alla fine della stagione: `match/` è di TASK-552,
  la scansione li ha già passati a lei.
- La coda dello stretching e le altre code d'invio: TASK-572.
- Arrotondare i pesi in lb ai dischi da 5 lb: oggi nessuna pagina lo fa.
- Il plurale in `stretch/StretchWeek.tsx` («0 séances»): fatto da 540 E1.
- `App.tsx` (`key` su `OutingsToday`): non serve con l'azzeramento
  nell'hook.

## Stato

- 2026-12-05 — parte 0: i sei punti verificati su `origin/main`
  `32c2f852`; nessun file occupato; lista dei file al Coordinatore.
  Nessun codice prima del suo via.
- 2026-12-05 — via del Coordinatore (fork 4) ad A e B; A #2134 in main
  `3f87c699`, B #2141 in main `e59ae0a0`.
- 2026-12-05 15:51Z — domanda 1: «Sì, lb e mi». C #2176 in main
  `4b6aba7a` (2026-12-07).
- 2026-12-05 16:03Z — domanda 2: «Sì, questi testi» per Esplora. Il disco
  T9 si stacca in serata: D1 e D2 restano solo in locale, intatte al
  ritorno (2026-12-07).
- 2026-12-07 — D1 #2178 in main `1669ad72` (lista D1 più
  `feed/RoutinePost.test.tsx` e `stretch/MyRoutines.test.tsx`, che
  verificavano «1 exercises», col sì del Coordinatore); D2 #2182 in main
  `534e4bd3`.

## Esito

Fatto: i sei difetti corretti in cinque PR, tutte in `main` il 2026-12-07.

- A (#2134): l'attrezzatura nuova tiene l'`id` creato, un secondo «Save»
  dopo l'errore della foto la aggiorna invece di farne un'altra, e
  chiudere l'editor la mostra nella lista; il mese d'acquisto usa il
  giorno del telefono (`gym/program` `isoDate`).
- B (#2141): Yoga e Stretching rileggono la settimana a ogni attività
  salvata (`total`), «Oggi» passa al giorno nuovo quando l'app torna in
  primo piano in un altro giorno (`stretch/useOpenedDay.ts`, nuovo), e
  le uscite non mostrano più quelle dello sport di prima.
- C (#2176): consigli del Coach e «La prossima volta» nelle unità delle
  Impostazioni, lb e mi con «Miles» (`planWeight`, `planDistance`); con
  i km il testo resta identico. Quattro chiavi senza unità al loro posto.
- D1 (#2178): «1 exercise» al singolare nei cinque punti con `tPlural`;
  la chiave «{minutes} min · {count} exercises» tolta dalle tabelle.
- D2 (#2182): in cima a Esplora «1 disegno in 1 città» (senza «prima i
  più vicini»), «12 disegni in 1 città · prima i più vicini», «1 disegno»
  senza città; due chiavi nuove.

Nessuna ADR. Restano (del Coordinatore): OTA 39 e la prova sul telefono.
Fuori dal task: lo stesso lampo dello sport di prima in
`match/useMatches.ts` (per la 552).
