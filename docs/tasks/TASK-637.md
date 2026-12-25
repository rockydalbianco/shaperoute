# TASK-637 — La lista della spesa da «My plan»

**Stato**: Done · 2026-12-25 · parte 0 chiusa il 2026-12-21; A in `main`
(#2400, 7bf225bf); B accesa con #2463 (7277a394), fuori con l'OTA 49
(d62ca915); provata da Luca sul telefono il 2026-12-25
**Fase**: 5 · **Branch**: `docs/TASK-637-part-0` (spinto senza PR, nel
lotto del Coordinatore); il codice in `feat/TASK-637-a-shopping-list`
**ADR**: nessuno nuovo: è una parte di «My plan» di ADR-0397 e ne segue le
regole; le scelte tecniche sono qui sotto, «Decise dall'agente»
**Dimensione**: S · **Migrazione**: nessuna · **Server, motore, nativo,
privacy**: nessuno · **Esce con**: un OTA

## Obiettivo

In «My plan» un tasto «Shopping list»: i cibi della settimana del piano
sommati («Chicken breast · 1,2 kg», «Oats · 350 g»), da spuntare al
supermercato e da mandare come testo con «Share».

## Da dove viene

Quinto studio del 2026-12-21 (12-21 bis), voce 1 («Alimentazione — la
lista della spesa da «My plan»»), scelta dall'utente il 2026-12-21 («Sì,
tutte e 5»); numero dal Coordinatore (fork 7), nessun ADR, nessuna
migrazione.

## Paletti (da TASK-489 e ADR-0397, non si discutono)

- **MuW non decide niente**: somma solo quello che l'utente (o la sua
  dietista) ha scritto nel piano. Nessun cibo proposto, nessuna quantità
  arrotondata «per la confezione», nessun cibo sostituito.
- I grammi sono quelli del piano: un cibo cotto («Rice, cooked») resta
  cotto, non si converte in crudo. Un cibo scritto con due nomi diversi
  resta su due righe.
- Tutto resta **sul telefono** (ADR-0397, precisazione 3): il piano e le
  spunte non vanno al server. Il testo esce solo se l'utente tocca
  «Share», e lo manda lui con il foglio di condivisione del telefono:
  nessuna frase nuova nella privacy.

## Cosa c'è oggi (letto su `origin/main` 27e7a88f, 2026-12-21)

- `nutrition/plan.ts`: `WeekPlan` = sette `DayMeals`, quattro pasti di
  `Portion` (cibo intero + grammi interi, 1–5000).
- Le ricette entrano nel piano **già come ingredienti**
  (`useNutrition.ts`, `addRecipeToPlan` → `withServing`: una porzione per
  ingrediente): la lista non deve aprire niente.
- `nutrition/PlanView.tsx`: il tasto «Copy this day to…» con
  `gymStyles.button` e il suo foglio (`NutritionSheet`); qui va il tasto
  nuovo.
- `nutrition/foodNames.ts`, `foodNameIn`: il nome di un cibo nella lingua
  dell'app (i cibi propri tengono il nome scritto dall'utente).
- L'acqua (`WaterSheet.tsx`) segue già le unità dell'app (ml / fl oz):
  la lista fa lo stesso.
- I cibi non hanno una categoria o un reparto: l'ordine per reparto non
  si può fare senza inventarlo.
- Nessun «shopping», «grocery», «lista della spesa» in app, nei task, in
  DECISIONS o nelle PR (controllo del 2026-12-21).

## Le scelte dell'utente (parte 0, una alla volta, 2026-12-21)

1. **Quali giorni.** Proposta: all'apertura tutta la settimana (lunedì–
   domenica), con un selettore «Whole week» / «From today» per sommare
   solo da oggi a domenica. **Risposta: «Sì, settimana intera».**
   Scartata: solo da oggi, senza scelta.
2. **Le spunte.** Proposta: restano fino a lunedì (inizio della settimana
   nuova), poi si azzerano da sole; solo sul telefono; un cambio del piano
   a metà settimana non toglie la spunta di un cibo. **Risposta: «Sì,
   fino a lunedì».** Scartata: azzerate a ogni apertura.
3. **L'ordine.** Proposta: alfabetico nella lingua dell'app; un cibo
   spuntato va in fondo, in grigio. **Risposta: «Sì, alfabetico».**
   Scartata: l'ordine dei pasti della settimana.
4. **Le unità.** Proposta: come l'acqua. Con i chilometri grammi sotto i
   1000 g («350 g»), chili con un decimale da lì («1,2 kg»); con le miglia
   once sotto la libbra («12 oz»), libbre con un decimale da lì
   («2.6 lb»). **Risposta: «Sì, come l'acqua».** Scartata: sempre g e kg.

Le domande della parte 0 sono finite il 2026-12-21.

Le ricette non sono una domanda: entrano già nel piano come ingredienti.

## Decise dall'agente su delega dell'utente (tecniche)

1. Funzioni pure in un file nuovo `nutrition/shoppingList.ts`: somma per
   `food.key` (stesso cibo = stessa riga), nome con `foodNameIn`, ordine
   con `Intl.Collator` della lingua dell'app, giorni «da oggi» con
   `WEEKDAYS` da `weekdayOf(today)` a `sun`; quantità in testo con le
   unità dell'app (il confine g/kg a 1000 g, oz/lb a 16 oz). Il nome non
   è `ShoppingList.ts`/`shoppingList.tsx` gemelli: il foglio si chiama
   `ShoppingSheet.tsx` (disco del Mac che ignora le maiuscole).
2. Le spunte in un documento nuovo del telefono
   (`nutrition-shopping-ticks.json` con `ownedKept`: ogni account ha le
   sue, lasciate andare con l'account in `account/phoneOwners.ts`, su
   richiesta del Coordinatore):
   `{ week: <lunedì LocalDay>, keys: string[] }`. Letto con una settimana
   diversa da quella di oggi vale vuoto: l'azzeramento del lunedì non ha
   bisogno di un timer.
3. «Share» usa `Share.share` di React Native (già usato in
   `settings/ShareMuwRow.tsx`): prima riga «Shopping list», poi «– nome ·
   quantità» per ogni cibo ancora da spuntare (tutti, se nessuno è
   spuntato). Con tutto spuntato il tasto è spento.
4. Il tasto sta sotto «Copy this day to…» con lo stesso aspetto e c'è
   sempre, anche col piano vuoto: il foglio dice allora «Nothing to buy:
   your plan is empty.», così il tasto non appare e scompare.
5. **Interruttore** `SHOPPING_LIST_ON` in un file nuovo
   (`nutrition/shoppingListOn.ts`), spento in A: con l'interruttore spento
   `PlanView.tsx` non mostra il tasto. Si accende in B col «sì»
   dell'utente dopo le foto dal simulatore.

## Testi

Approvati dall'utente il 2026-12-21 in cinque colonne («Sì, approvo»,
scritto nella chat di Pompo e girato qui con le sue parole). Francese col «tu» (TASK-590 B1). «Share» e «Done» ci sono già.
La riga di un cibo è «Chicken breast · 1,2 kg», uguale in tutte le lingue
(nome del cibo nella lingua dell'app). Per VoiceOver e TalkBack nessuna
frase nuova: ogni riga è una casella (`accessibilityRole="checkbox"`,
`accessibilityState.checked`) con etichetta «nome, quantità».

| en | it | de | fr | es |
|---|---|---|---|---|
| Shopping list | Lista della spesa | Einkaufsliste | Liste de courses | Lista de la compra |
| Whole week | Tutta la settimana | Ganze Woche | Toute la semaine | Toda la semana |
| From today | Da oggi | Ab heute | À partir d'aujourd'hui | Desde hoy |
| Nothing to buy: your plan is empty. | Niente da comprare: il tuo piano è vuoto. | Nichts zu kaufen: Dein Plan ist leer. | Rien à acheter : ton plan est vide. | Nada que comprar: tu plan está vacío. |
| Nothing to buy from today to Sunday. | Niente da comprare da oggi a domenica. | Von heute bis Sonntag gibt es nichts zu kaufen. | Rien à acheter d'aujourd'hui à dimanche. | Nada que comprar de hoy al domingo. |
| Added up from your plan as you wrote it. Ticks clear on Monday. | Sommato dal tuo piano, come l'hai scritto. Le spunte si azzerano il lunedì. | Aus deinem Plan zusammengezählt, so wie du ihn geschrieben hast. Die Häkchen werden am Montag gelöscht. | Additionné depuis ton plan, tel que tu l'as écrit. Les coches s'effacent le lundi. | Sumado de tu plan, tal como lo escribiste. Las marcas se borran el lunes. |

## Le parti

### A — La lista, il foglio, il tasto (una PR, solo app, spenta)

File previsti (lista mandata al Coordinatore prima del codice):

- nuovi: `apps/mobile/src/nutrition/shoppingList.ts` (+ `.test.ts`),
  `apps/mobile/src/nutrition/shoppingTicks.ts` (+ `.test.ts`),
  `apps/mobile/src/nutrition/ShoppingSheet.tsx` (+ `.test.tsx`),
  `apps/mobile/src/nutrition/shoppingListOn.ts`;
- cambiati: `apps/mobile/src/nutrition/PlanView.tsx` (+ `.test.tsx`),
  `apps/mobile/src/i18n/{it,de,fr,es}.ts` (al turno i18n),
  `apps/mobile/src/account/phoneOwners.ts` (file a turno, dato dal
  Coordinatore).

Criteri di accettazione:

- [x] Stesso cibo in giorni e pasti diversi = una riga, grammi sommati;
      «From today» somma solo da oggi a domenica.
- [x] Ordine alfabetico nella lingua dell'app; gli spuntati in fondo.
- [x] Quantità: g < 1000 ≤ kg (un decimale, virgola dove la lingua la
      scrive); oz < 16 ≤ lb con le miglia.
- [x] Spunte salvate sul telefono, vuote in una settimana nuova.
- [x] «Share» manda solo i cibi non spuntati; spento con tutto spuntato.
- [x] Interruttore spento: nessun tasto in «My plan».
- [x] Test deterministici; guardie di `i18n/` verdi.

Esito A: #2400 in `main` 7bf225bf il 2026-12-22, CI verde; 76 test
toccati verdi in locale; il blocco i18n «TASK-637» sta dopo quello di
TASK-625 B.

### B — Accensione

Foto dal simulatore al turno del Coordinatore, «sì» dell'utente,
`SHOPPING_LIST_ON = true`, OTA del Coordinatore.

Esito B (2026-12-23): foto al turno del Coordinatore (iPhone 17, Expo Go,
`main` a6c1fa5d con l'interruttore acceso solo in locale; dati di prova
miei, file di Expo Go rimessi come prima): tasto in «My plan», settimana
intera, spuntati in fondo, «From today», foglio di condivisione di iOS (il
testo lascia fuori gli spuntati), tono scuro. Foto in `out/TASK-637/shots/`
(fuori dal repo). L'utente: «Sì, accendila». Accensione: PR #2463 (solo
`shoppingListOn.ts`), in `main` il 2026-12-22 (7277a394). OTA 49
pubblicato dal Coordinatore il 2026-12-25 da d62ca915: la lista è accesa
per tutti. Resta la prova di Luca sul telefono, poi la riga in
`COMPLETATI.md` e lo stato `Done`.

## Esito

Done il 2026-12-25. In «My plan» il tasto «Shopping list» somma i cibi
della settimana intera (o solo da oggi a domenica), in ordine alfabetico,
con le unità che seguono quelle dell'app come l'acqua (g e kg, o oz e lb);
si spuntano al supermercato (gli spuntati vanno in fondo, in grigio, e si
azzerano il lunedì) e si condivide la lista come
testo, senza gli spuntati. Solo app, nessun server. A #2400, accensione
#2463, OTA 49 del 2026-12-25. Luca l'ha provata sul telefono il
2026-12-25 («provate tutto top procedi», detto a Pompo).
