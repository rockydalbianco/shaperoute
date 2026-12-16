# TASK-614 — «Recenti» e «Come ieri» nel diario di «Nutrition»

**Stato**: In corso · parte 0 (solo documenti) aperta il 2026-12-16;
prossimo: le domande di prodotto all'utente, una alla volta
**Fase**: 5 · **Branch**: `docs/TASK-614-part-0` (spinto senza PR, nel
lotto del Coordinatore); il codice in `feat/TASK-614-a-recent-foods`
**ADR**: nessuno nuovo: è una parte del diario di ADR-0397 e ne segue le
regole; le scelte tecniche sono qui sotto, «Decise dall'agente»
**Dimensione**: S · **Migrazione**: nessuna · **Server, motore, nativo,
privacy**: nessuno · **Esce con**: un OTA

## Obiettivo

Nel diario di «Nutrition»: aprendo «Add food» senza scrivere niente, i cibi
usati di recente con la porzione dell'ultima volta (un tocco e c'è); su un
pasto vuoto, «Same as yesterday» copia lo stesso pasto del giorno prima.

## Da dove viene

Scansione del 2026-12-12, secondo giro, voce 1 («Alimentazione — Recenti e
Come ieri nel diario», raccomandata «sì, per primo»), scelta dall'utente il
2026-12-12 («Sì, tutte e 4»); numero dal Coordinatore (fork 7).

## Paletti (da TASK-489 e ADR-0397, non si discutono)

- **Nessun cibo, porzione o pasto proposto da MuW**: i recenti sono solo
  quello che l'utente ha già scritto nel suo diario, con i suoi grammi;
  «Same as yesterday» copia solo quello che l'utente ha scritto il giorno
  prima. Nessuna «porzione consigliata», nessun ordine «più sano».
- Il diario resta **solo sul telefono** e del telefono (ADR-0397,
  precisazione 3): niente esce dal telefono, niente va al server.
- «Same as yesterday» **non toglie mai** quello che l'utente ha scritto a
  mano: come «Eaten as planned», c'è solo su un pasto vuoto.
- Si scrive solo fino a oggi: i giorni dopo oggi non si scrivono (come
  oggi nel diario).

## Cosa c'è oggi (letto su `origin/main` f7966bc3, 2026-12-16)

- `nutrition/AddFoodSheet.tsx`, `foodsFor`: con niente scritto la scheda
  mostra solo i cibi propri dell'utente (`ownFoods.slice(0, 30)`); con
  qualcosa scritto, cerca tra i propri e nella tabella di base.
- `nutrition/plan.ts`: un `Portion` porta il cibo **intero** com'era quando
  è stato scritto (un giorno già nel diario tiene i suoi numeri anche se il
  cibo cambia dopo) e i grammi.
- `nutrition/diary.ts`: il diario è `{ giorno: DayMeals }`, quattro pasti;
  `eatenAsPlanned` scrive tutto il giorno dal piano, offerto solo se il
  giorno è vuoto (`DiaryView.tsx`, `asPlanned`).
- `nutrition/useNutrition.ts`: legge un file per mese
  (`nutrition-diary-YYYY-MM.json`, `nutritionStore.ts`) e li tiene in
  memoria; scrive con `keptDocument` (TASK-566: prima la copia, poi il
  file).
- `nutrition/MealCard.tsx`: ha già due posti liberi, `beside` (accanto ad
  «Add food») e `children` (sotto le porzioni).
- Nessun «recent», «copy meal», «yesterday» in `nutrition/`; nessuna PR,
  branch o sessione su questo (controllo del 2026-12-16).
- `DiaryView.tsx` era nella #2320 (TASK-611, acqua): in `main` dal
  2026-12-16 10:39Z, quindi libero.

## Decise dall'agente su delega dell'utente (tecniche)

1. **I recenti si ricavano dal diario**, non da un file nuovo: gli ultimi
   30 giorni fino al giorno aperto (al più due file di mese, già letti da
   `useNutrition`). Niente file in più, niente copia in più da tenere
   allineata, niente riga nuova nella privacy: cancellato un giorno, i
   suoi cibi escono dai recenti da soli.
2. Un cibo è lo stesso cibo per la sua `key`; vale il `Portion`
   dell'ultima volta (cibo com'era allora e grammi). Un cibo proprio poi
   cancellato dall'utente esce dai recenti (`ownFoods` non lo ha più); un
   cibo proprio cambiato si mostra coi numeri di oggi.
3. «Same as yesterday» copia i `Portion` così com'erano, come «Eaten as
   planned» copia il piano: un cambio successivo al giorno prima non
   raggiunge il giorno copiato.
4. Il tasto sta nella `MealCard` attraverso `children`, così
   `MealCard.tsx` non cambia.
5. Funzioni pure in file nuovi (`recentFoods.ts`, `sameAsDayBefore.ts`)
   coi loro test; `diary.ts` non cambia.
6. **Nessun interruttore**: la parte aggiunge e non toglie niente, e
   «Nutrition» è già accesa; esce con l'OTA del Coordinatore.

## Le scelte dell'utente (parte 0, una alla volta)

*(si compilano con le risposte)*

## Testi

*(in cinque colonne, approvati dall'utente in chat; si compilano con la
risposta)*

## Le parti

### A — Recenti e «Same as yesterday» (una PR, solo app)

File previsti (lista da mandare al Coordinatore prima del codice):

```
apps/mobile/src/nutrition/recentFoods.ts          (nuovo)
apps/mobile/src/nutrition/recentFoods.test.ts     (nuovo)
apps/mobile/src/nutrition/sameAsDayBefore.ts      (nuovo)
apps/mobile/src/nutrition/sameAsDayBefore.test.ts (nuovo)
apps/mobile/src/nutrition/RecentFoods.tsx         (nuovo: la lista nella scheda)
apps/mobile/src/nutrition/RecentFoods.test.tsx    (nuovo)
apps/mobile/src/nutrition/AddFoodSheet.tsx
apps/mobile/src/nutrition/AddFoodSheet.test.tsx
apps/mobile/src/nutrition/useNutrition.ts
apps/mobile/src/nutrition/useNutrition.test.ts
apps/mobile/src/nutrition/DiaryView.tsx
apps/mobile/src/nutrition/DiaryView.test.tsx
apps/mobile/src/i18n/it.ts, de.ts, fr.ts, es.ts   (al turno della coda)
```

## Criteri di accettazione

- [ ] Con niente scritto, «Add food» del diario mostra i recenti (dal
      diario, fino a 30 giorni prima del giorno aperto) sopra i cibi
      propri; scrivendo, la ricerca è quella di oggi.
- [ ] Un recente porta i grammi dell'ultima volta; un cibo proprio
      cancellato non c'è.
- [ ] «Same as yesterday» c'è solo su un pasto vuoto, solo se lo stesso
      pasto del giorno prima ha qualcosa, e copia quelle porzioni.
- [ ] Niente va al server; nessun file nuovo sul telefono.
- [ ] Test deterministici per le funzioni pure e per i due tocchi nel
      diario; `tsc` e i test dei guardiani dei testi verdi.

## Fuori scope

- Recenti nel piano della settimana e negli ingredienti delle ricette.
- «Copia tutto il giorno di ieri» (c'è già «Eaten as planned» per il
  piano) e copia da un giorno scelto a mano.
- Pasti «preferiti» o salvati con un nome.
- Qualsiasi ordine o suggerimento che non sia «l'ultima volta».

## Esito

*(a fine task)*
