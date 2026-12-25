# TASK-629 — «Quick add»: calorie senza cibo nel diario di «Nutrition»

**Stato**: Done · 2026-12-23 · #2401 (A, `6b0655e7`) e #2452 (B,
`a3216331`) in `main`, «Quick add» acceso; pubblicato con l'OTA 49 il
2026-12-25 e provato dall'utente sul telefono; non resta niente
**Fase**: 5 · **Branch**: `docs/TASK-629-close` (spinto senza PR, nel
lotto del Coordinatore); il codice in `feat/TASK-629-a-quick-add` e
`feat/TASK-629-b-quick-add-on`
**ADR**: ADR-0397, precisazione 13 (nessuna ADR nuova, confermato dal
Coordinatore): è una parte del diario e ne segue le
regole; le scelte tecniche sono qui sotto, «Decise dall'agente»
**Dimensione**: S · **Migrazione**: nessuna · **Server, motore, nativo,
privacy**: nessuno · **Esce con**: un OTA (A spenta), poi B accende

## Obiettivo

Nel diario di «Nutrition», dentro «Add food»: «Quick add», per scrivere
un pasto col solo numero delle calorie (e, se si sa, i macronutrienti),
senza cercare un cibo, senza grammi e senza creare un cibo proprio. Per
il ristorante, la cena dagli amici, il piatto che non si pesa.

## Esito

- **A** (#2401, 2026-12-22): tutto il «Quick add», spento.
- **B** (#2452, 2026-12-23): acceso col sì dell'utente («Sì, accendi») su
  quattro foto del simulatore (`out/TASK-629/foto/` del checkout
  principale), **non** dopo una prova sul telefono come diceva il piano:
  quella viene dopo l'OTA. Dalle foto, corretto lo spazio tra le
  etichette di proteine, carboidrati e grassi e i loro campi.
- Trovato con le foto, in tutta l'app: un bottone spento non sembra
  spento, perché `Tap` copre l'opacità dello stile. Lo fa TASK-675.
- **OTA 49** (2026-12-25, dal commit `d62ca915`, pubblicato dal
  Coordinatore): contiene #2401 e #2452, «Quick add» acceso per tutti.
- **Prova sul telefono** (2026-12-25): riuscita. Parole dell'utente nella
  chat di Pompo (riferite da quella sessione): «provate tutto top
  procedi», in risposta a un elenco di prove con dentro «Quick add». È un
  sì all'insieme: non dice l'esito dei singoli passi qui sotto.

**Resta**: niente.

I passi proposti per la prova (in italiano):

- «Alimentazione», un pasto di oggi, «Aggiungi cibo» → «Aggiunta
  rapida» sotto la ricerca; nome «Pizza al ristorante», 850 kcal,
  «Aggiungi»: la riga è il nome con 850 kcal, senza grammi, e il
  totale del pasto sale di 850;
- tocca la riga: il modulo si riapre coi numeri; scrivi anche
  proteine, carboidrati e grassi, «Salva»: ora contano nelle barre;
- un altro senza nome, con le sole calorie: la riga dice «Aggiunta
  rapida»; toccala e «Togli»: sparisce;
- di nuovo «Aggiungi cibo»: nei «Recenti» c'è «Pizza al ristorante»
  coi suoi numeri, e non quello senza nome;
- il giorno dopo, sullo stesso pasto vuoto, «Come ieri»: copia anche
  la pizza.

## Da dove viene

Studio del 2026-12-21 (Pompo, local_bc1a9101), voce 2 («Alimentazione —
Solo calorie: aggiungere un numero senza cibo»), scelta dall'utente il
2026-12-21 («Sì, tutte»); numero dal Coordinatore (fork 7).

## Paletti (da TASK-489 e ADR-0397, non si discutono)

- **Il numero è dell'utente**: MuW non stima, non propone e non corregge
  le calorie di un «Quick add» (niente AI, niente «di solito una pizza
  fa…»). Nessun obiettivo proposto da MuW.
- Il diario resta **solo sul telefono** e del telefono (ADR-0397,
  precisazione 3): niente esce dal telefono, niente va al server, nessuna
  frase nuova nella privacy.
- Un «Quick add» conta nel bilancio del giorno come ogni altra riga del
  pasto (anelli, totale del pasto, bilancio con l'attività).
- Si scrive solo fino a oggi, come il resto del diario.

## Cosa c'è oggi (letto su `origin/main` 18795504, 2026-12-21)

- `nutrition/plan.ts`: un `Portion` è `{ food: Food; grams: number }`,
  grammi da 1 a 5000; `mealsFrom` scarta una porzione che non legge.
- `nutrition/foods.ts`: un `Food` ha `kcalPer100g` (0–900) e proteine,
  carboidrati e grassi per 100 g, ciascuno facoltativo (`null`).
- `nutrition/intake.ts`: `portionsKcal` somma `kcalOf(food, grams)`;
  `macrosOf` lascia fuori **intero** un cibo a cui manca uno dei tre
  macronutrienti e lo dice (`complete: false`): «mezzo cibo
  ingannerebbe».
- `nutrition/OwnFoodForm.tsx`: oggi l'unica strada per un piatto senza
  cibo è «Add my own food», che chiede le calorie **per 100 g** e poi i
  grammi.
- `nutrition/AddFoodSheet.tsx` è usato dal diario, dal piano della
  settimana (`PlanView.tsx`) e dagli ingredienti delle ricette
  (`RecipeSheet.tsx`, `userRecipes/IngredientsStep.tsx`).
- `nutrition/MealCard.tsx`: la riga è «Banana · 120 g» con le kcal a
  destra; il tocco apre il cambio dei grammi o la rimozione.
- Nessun export del diario: il diario non esce dal telefono (né CSV né
  «Scarica i miei dati», che legge solo il server).
- Nessun «quick add», «quickAdd» nel codice; nessuna PR, branch o
  sessione (controllo del 2026-12-21).
- **Ordine**: `AddFoodSheet.tsx`, `DiaryView.tsx`, `useNutrition.ts` sono
  nella lista di TASK-614 (bozza #2329, aspetta le foto dal simulatore):
  la parte A parte solo con #2329 in `main` e la lista file approvata dal
  Coordinatore.

## Decise dall'agente su delega dell'utente (tecniche)

1. **Un «Quick add» è un `Portion`** del diario, così bilancio, anelli,
   totale del pasto, «Same as yesterday» (614) e macronutrienti lo contano
   senza codice nuovo: il suo `Food` ha `source: "quick"`, `grams: 100`
   fissi e, nei campi «per 100 g», i numeri interi scritti dall'utente.
   Un `Portion` di tipo diverso avrebbe toccato `plan.ts`, `intake.ts`,
   `dayBalance.ts`, `MealCard.tsx` e il piano: tanti file in comune per lo
   stesso risultato.
2. Limiti di un «Quick add» (diversi da quelli per 100 g di un cibo):
   calorie intere da 1 a 5000 kcal; proteine, carboidrati e grassi interi
   da 0 a 500 g; nome facoltativo fino a 60 caratteri (`FOOD_NAME_MAX`).
   Senza nome si tiene `""` (nel codice non è `null`: `Food.name` è una
   stringa) e si mostra «Quick add» nella lingua dell'app. La lettura sta in `quickAdd.ts`, chiamata da `foodFrom` per
   `source: "quick"`.
3. La `key` è `quick:` più il nome in minuscolo con gli spazi ridotti
   (`quick:pizza al ristorante`): due «Quick add» con lo stesso nome sono
   lo stesso recente e vale l'ultimo. Senza nome la `key` è `quick:` e i
   recenti (614, `recentPortions.ts`) la saltano.
4. Un «Quick add» **non** diventa mai un cibo proprio: non va in
   `nutrition-foods.json` e la ricerca non lo trova.
5. **Interruttore** `QUICK_ADD_ON = false` in `quickAddOn.ts` (come
   `waterOn.ts`): spento, «Add food» è quello di oggi. Siccome nessun
   «Quick add» esiste prima che B lo accenda, una versione dell'app più
   vecchia (che scarterebbe `source: "quick"`) non ne incontra.
6. Nessun file nuovo sul telefono, niente al server, nessuna dipendenza.

## Le scelte dell'utente (parte 0, una alla volta)

1. **Quali numeri.** Proposta: calorie obbligatorie; proteine,
   carboidrati e grassi facoltativi, che contano nelle barre dei
   macronutrienti solo se scritti tutti e tre (la regola di oggi per un
   cibo: mezzo cibo ingannerebbe, e la pagina lo dice). **Risposta:
   «Calorie + 3 facoltativi».** Scartate: calorie + proteine (avrebbe
   cambiato la regola dei macronutrienti); solo calorie.
2. **Dove c'è e com'è la riga.** Proposta: solo nel diario, non nel piano
   della settimana né negli ingredienti delle ricette (restano cibi con
   grammi). Nel pasto la riga è il nome («Pizza al ristorante») con le
   kcal a destra, senza grammi; senza nome si legge «Quick add». Un tocco
   riapre lo stesso modulo per cambiare i numeri o togliere la riga.
   **Risposta: «Solo diario».** Scartata: diario e piano.
3. **«Recent» e «Same as yesterday».** Proposta: «Same as yesterday»
   copia anche i «Quick add» (copia il pasto com'era); nei «Recent»
   compaiono solo quelli con un nome («Pizza al ristorante · 850 kcal»),
   coi numeri dell'ultima volta, e un tocco lo rimette nel pasto; quelli
   senza nome no, sarebbero tutti «Quick add» uguali. **Risposta: «Con
   nome nei Recenti».** Scartata: mai nei recenti.

Le domande della parte 0 sono finite il 2026-12-21.

## Testi

Approvati dall'utente il 2026-12-21 in chat, in cinque colonne («Sì,
approvo»). I bottoni riusano parole già nell'app: «Add», «Save»,
«Remove», «Cancel». La riga nel pasto e nei recenti è «{nome} · 850
kcal», uguale in tutte le lingue; per VoiceOver la riga del pasto è
«{nome}, 850 kcal» (nessuna parola nuova).

| en | it | de | fr | es |
|---|---|---|---|---|
| Quick add | Aggiunta rapida | Schnelleintrag | Ajout rapide | Adición rápida |
| Just the calories, no food or grams | Solo le calorie, senza cibo né grammi | Nur die Kalorien, ohne Lebensmittel und Gramm | Juste les calories, sans aliment ni grammes | Solo las calorías, sin alimento ni gramos |
| Name (optional) | Nome (facoltativo) | Name (optional) | Nom (facultatif) | Nombre (opcional) |
| Calories (kcal) | Calorie (kcal) | Kalorien (kcal) | Calories (kcal) | Calorías (kcal) |
| Protein (g) | Proteine (g) | Eiweiß (g) | Protéines (g) | Proteínas (g) |
| Carbs (g) | Carboidrati (g) | Kohlenhydrate (g) | Glucides (g) | Carbohidratos (g) |
| Fat (g) | Grassi (g) | Fett (g) | Lipides (g) | Grasas (g) |
| Optional. They count in protein, carbs and fat only if you write all three. | Facoltativi. Contano in proteine, carboidrati e grassi solo se li scrivi tutti e tre. | Freiwillig. Sie zählen bei Eiweiß, Kohlenhydraten und Fett nur, wenn du alle drei einträgst. | Facultatifs. Ils comptent dans les protéines, glucides et lipides seulement si tu remplis les trois. | Opcionales. Cuentan en proteínas, carbohidratos y grasas solo si escribes los tres. |

Per chi legge con VoiceOver o TalkBack (un recente col nome):

| en | it | de | fr | es |
|---|---|---|---|---|
| Add {name}, {kcal} | Aggiungi {name}, {kcal} | {name} hinzufügen, {kcal} | Ajouter {name}, {kcal} | Añadir {name}, {kcal} |

## Le parti

### A — «Quick add» nel diario (una PR, solo app, interruttore spento)

Parte solo con #2329 (TASK-614) in `main` e il via del Coordinatore a
questa lista (prevista, da rileggere su `main` di quel giorno):

```
apps/mobile/src/nutrition/quickAdd.ts            (nuovo: lettura, limiti, key)
apps/mobile/src/nutrition/quickAdd.test.ts       (nuovo)
apps/mobile/src/nutrition/quickAddOn.ts          (nuovo: QUICK_ADD_ON = false)
apps/mobile/src/nutrition/QuickAddForm.tsx       (nuovo: il modulo)
apps/mobile/src/nutrition/QuickAddForm.test.tsx  (nuovo)
apps/mobile/src/nutrition/foods.ts               (source "quick")
apps/mobile/src/nutrition/foods.test.ts
apps/mobile/src/nutrition/AddFoodSheet.tsx       (la voce, solo dal diario)
apps/mobile/src/nutrition/MealCard.tsx           (la riga senza grammi)
apps/mobile/src/nutrition/DiaryView.tsx          (apre il modulo, tocco sulla riga)
apps/mobile/src/nutrition/DiaryView.test.tsx
apps/mobile/src/nutrition/recentPortions.ts      (614: salta i senza nome)
apps/mobile/src/nutrition/recentPortions.test.ts
apps/mobile/src/nutrition/foodNames.ts           (il nome di uno senza nome)
apps/mobile/src/nutrition/foodNames.test.ts
apps/mobile/src/nutrition/RecentFoods.tsx        (il recente senza grammi)
apps/mobile/src/nutrition/RecentFoods.test.tsx
apps/mobile/src/i18n/it.ts, de.ts, fr.ts, es.ts  (al turno i18n del Coordinatore)
```

### B — Accensione

Era prevista dopo la prova sul telefono; l'utente ha detto sì sulle foto
del simulatore. File: `quickAddOn.ts` (`true`), `quickAdd.test.ts`,
`QuickAddForm.tsx` (lo spazio), `DiaryView.test.tsx` (un commento).

## Criteri di accettazione

- [x] Con l'interruttore acceso, «Add food» del diario ha «Quick add»
      (con «Just the calories, no food or grams»); nel piano e nelle
      ricette no. Spento, tutto è come oggi.
- [x] Il modulo chiede nome facoltativo, calorie (1–5000) e proteine,
      carboidrati, grassi facoltativi (0–500 g); «Add» si tocca solo con
      le calorie scritte.
- [x] La riga nel pasto è il nome (o «Quick add») e le kcal, senza
      grammi; conta nel totale del pasto, negli anelli e nel bilancio.
- [x] Nei macronutrienti conta solo con tutti e tre; altrimenti è
      lasciato fuori e la pagina lo dice, come per un cibo.
- [x] Un tocco sulla riga riapre il modulo coi suoi numeri: «Save» li
      cambia, «Remove» toglie la riga.
- [x] «Same as yesterday» lo copia; nei «Recent» c'è solo col nome, coi
      numeri dell'ultima volta.
- [x] Non diventa un cibo proprio; niente va al server; nessun file nuovo
      sul telefono.
- [x] Test deterministici per `quickAdd.ts`, il modulo e i tocchi nel
      diario; `tsc` e i test dei guardiani dei testi verdi.

## Fuori scope

- «Quick add» nel piano della settimana e negli ingredienti delle ricette
  (scelta 2 dell'utente).

- Calorie stimate da MuW, da una foto (489 M) o dall'AI.
- Un «Quick add» salvato come cibo proprio o come pasto preferito.
- Export del diario.
