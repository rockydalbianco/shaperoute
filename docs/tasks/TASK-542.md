# TASK-542 — Tre scelte piccole: editor del post, Workouts, spazio aereo

**Stato**: Done · **Coordinatore**: fork 3 · 2026-12-04
**Branch**: `feat/TASK-542-workouts-airspace` (codice), `docs/TASK-542-part-0`,
`docs/TASK-542-closing`

**Esito**: #1924 in `main` (`ce227cfc`). (a) senza codice; (b) e (c) come
le scelte dell'utente. Restano l'OTA e la prova sul telefono.

Gruppo I della scansione del 2026-12-03, punto O27 a/b/c
(`out/prova-app-2026-12-03/PROPOSTE.md` della copia principale). Solo app.
Analisi su `origin/main` 2525cb19 in `out/TASK-542/PARTE-0.md`.

## Obiettivo

In «Workouts» il piano toccato si apre e l'allenamento fatto apre il suo
post; in volo lo spazio aereo dice «sotto · 300 m» / «sopra · 200 m» invece
di «inside» quando il pilota è nel contorno ma fuori dai limiti di quota.

## Scelte dell'utente (2026-12-04)

1. **(a) Due editor sul proprio post: chiusa senza codice.** Su `main` c'è
   già (TASK-529 B4, fa05163a): «Poster and video» e «Photo with track»
   aprono lo stesso editor (`SharePost`), il secondo sul formato «Photo».
   Restano i due pulsanti.
2. **(b) Workouts.** Il piano toccato apre la sua pagina (il wizard sul
   passo «plan», come la riga in «My plans»); «‹» chiude e torna a
   Workouts. La riga di un allenamento fatto con un post apre il post
   (`drawings.open`, come il calendario della palestra); senza post resta
   testo, senza aspetto da pulsante.
3. **(c) Spazio aereo, testi approvati in 5 lingue.** Vale per il widget
   «Nearest airspace» e per la riga dell'avviso (`nearLine`). Altezza
   nell'unità di quota del pilota (m o ft):

   | lingua | sotto | sopra |
   |---|---|---|
   | en | below · 300 m | above · 200 m |
   | it | sotto · 300 m | sopra · 200 m |
   | fr | en dessous · 300 m | au-dessus · 200 m |
   | de | darunter · 300 m | darüber · 200 m |
   | es | debajo · 300 m | encima · 200 m |

   «inside» resta quando il pilota è tra base e tetto e quando la quota non
   si conosce (`verticalM` null). Fuori dal contorno: la distanza, come oggi.

## Cosa fare

1. `gym/GymPlans.tsx`: prop `startPlan?: string` accanto a `startNew`;
   apre il wizard di quel piano sul passo «plan»; chiudere il wizard aperto
   così chiude il foglio.
2. `trainingmode/TrainingWorkoutsPage.tsx`: il piano passa la sua chiave a
   `GymPlansSheet`; le righe degli allenamenti con `drawing_id` diventano
   `Tap` che aprono il post; quelle senza restano `Text`/role `text`.
3. `air/airspaceNear.ts`: `Near` dice da che parte è la quota
   (`side: "below" | "above" | null`), calcolato dove si calcola
   `verticalM`.
4. `air/airspaceText.ts`: `acrossText` riceve l'unità di quota; due testi
   nuovi `tLater("below · {height}")`, `tLater("above · {height}")`;
   `FlightWidget.tsx` passa l'unità.
5. Traduzioni in `i18n/it.ts`, `fr.ts`, `de.ts`, `es.ts`.
6. Test dei file toccati più `tsc`; foto prima/dopo dal simulatore solo
   col turno del Coordinatore.

## Criteri di accettazione

- [x] Toccare un piano in Workouts apre quel piano, non la lista; «‹» torna
      a Workouts.
- [x] Un allenamento fatto con post apre il post; uno senza post non è un
      pulsante.
- [x] Nel contorno e sotto la base il widget dice «below · N m» (unità del
      pilota); sopra il tetto «above · N m»; dentro davvero «inside».
- [x] I due testi nuovi nelle 5 lingue come nella tabella.
- [x] Impronta iOS invariata (`5e1b5ce5`), nessuna dipendenza nuova.

## File toccati

```
apps/mobile/src/trainingmode/TrainingWorkoutsPage.tsx
apps/mobile/src/trainingmode/TrainingWorkoutsPage.test.tsx
apps/mobile/src/gym/GymPlans.tsx
apps/mobile/src/gym/GymPlans.test.tsx
apps/mobile/src/air/airspaceNear.ts
apps/mobile/src/air/airspaceNear.test.ts
apps/mobile/src/air/airspaceText.ts
apps/mobile/src/air/airspaceText.test.ts
apps/mobile/src/air/FlightWidget.tsx
apps/mobile/src/i18n/it.ts
apps/mobile/src/i18n/fr.ts
apps/mobile/src/i18n/de.ts
apps/mobile/src/i18n/es.ts
```

## Fuori scope

- Unire «Poster and video» e «Photo with track» (scelta (a): restano due).
- Altri cambi alla riga dell'avviso oltre al pezzo «inside».
- Un dettaglio dell'allenamento senza post.

## Scelte tecniche (deciso dall'agente su delega dell'utente)

- `GymPlansSheet` riceve `startPlan` accanto a `startNew`: il piano si apre
  sul passo «plan» come dalla sua riga; uscendo dal wizard aperto così
  (chiudi, salva, elimina) il foglio si chiude. Se il piano non c'è più, si
  apre la lista.
- `Near.side` (`"below" | "above" | null`) si calcola insieme a
  `verticalM` in `nearAirspaces`. `acrossText` riceve l'unità di quota e la
  usa per l'altezza; la riga dell'avviso (`nearLine`) la eredita.
- Chiavi nuove `below · {height}` e `above · {height}` (`tLater`).

## Esito

#1924 in `main` il 2026-12-04 (`ce227cfc`), con l'auto-merge armato da
fork 3. Test dei file toccati verdi (99), più FlightScreen,
AirspaceAlertLine e le tabelle i18n; solo file JS, nessuna dipendenza.
Restano l'OTA (fork 3, con il sì dell'utente) e la prova sul telefono:
in Workouts toccare un piano e un allenamento con post; in volo, sotto o
sopra uno spazio aereo. Le foto prima/dopo dal simulatore non sono state
fatte: servono il turno del Coordinatore.
