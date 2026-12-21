# TASK-563 — Più ricette, divise in primi, secondi e dolci

**Stato**: Done · 2026-12-05 · #2046 · 36 ricette in cinque gruppi; restano
l'OTA (il Coordinatore la chiede all'utente) e la prova sul telefono
**Fase**: 5 · **Filone**: Allenamento/Alimentazione
**Branch**: parte 0 `docs/TASK-563-part-0` (senza PR, la raccoglie il
Coordinatore nel lotto docs); codice `feat/TASK-563-more-recipes`
**ADR**: nessuna voce nuova: è una nota ad ADR-0397 (le ricette di MuW,
TASK-489 parte L) · numero dal Coordinatore (fork 4) il 2026-12-05
**Dipende da**: TASK-489 parte L (le 12 ricette, `RecipesView`, `DishFigure`)
**Si incrocia con**: TASK-564 (condividere la propria ricetta, sezione
«Ricette degli utenti» sotto la lista: viene dopo, in un'altra sessione)

## Obiettivo

L'utente il 2026-12-05: «AGGIUNGI PIù RICETTE E DIVIDI IN PRIMI SECONDI
DOLCI MA TUTTO HELTY...».

Alla fine, in Alimentazione → Ricette ci sono 36 ricette di MuW (12 di
oggi + 24 nuove) in cinque gruppi: Colazione, Primi, Secondi, Dolci,
Spuntini.

## Come sono fatte oggi le ricette (letto il 2026-12-05)

- `apps/mobile/src/nutrition/recipes.ts`: `RECIPES` (id, gruppo, porzioni,
  tempi, ingredienti come chiave della tabella + grammi, nome e passi in
  inglese) e `RECIPE_GROUPS` (`breakfast`, `main`, `snacks`).
- Calorie e macro **non sono scritte**: l'app le conta dalla tabella dei
  cibi (`foodTable.ts`, USDA FoodData Central SR Legacy, ADR-0397) con
  `recipeMath.ts`, come un giorno del diario.
- Lingue: nomi e passi in `nutrition/recipeTexts/{it,fr,de,es}.ts`; i nomi
  dei gruppi negli i18n (`tLater` in `RecipesView.tsx`).
- Aspetto: `DishFigure.tsx`, `DISH_LOOKS` = una tinta e una figura per id;
  due schede affiancate non hanno mai la stessa tinta (test).
- Le versioni cambiate dall'utente (`ownRecipes.ts`) sono salvate per id:
  il gruppo non è salvato.
- Server: nessuno. Tutto è nell'app.

## Parte 0 — le scelte dell'utente (2026-12-05, tutte sulla proposta)

1. **Gruppi**: «Restano tutti»: Colazione, Primi, Secondi, Dolci, Spuntini.
   «Pranzo e cena» sparisce. Le 8 ricette di oggi vanno in Primi (pasta al
   pomodoro, insalata di riso, zuppa di lenticchie, cuscus) e Secondi (pollo
   riso e broccoli, salmone, frittata di zucchine, caprese). **Gli id non
   cambiano**: le modifiche salvate dagli utenti restano.
2. **Quante**: «Di più: 8 per gruppo» → 24 nuove, poi «Sì, queste 6» sulle
   due in più per gruppo.
   - Primi: pasta integrale con zucchine e gamberi, pasta e ceci, minestrone
     di verdure, risotto ai funghi, insalata d'orzo con feta e verdure,
     vellutata di zucca, pasta integrale con broccoli e acciughe, spaghetti
     alle vongole.
   - Secondi: merluzzo al forno con pomodori e olive, tacchino al limone con
     insalata, tofu saltato con verdure, branzino al cartoccio con patate,
     tagliata con rucola e parmigiano, uova al pomodoro con pane integrale,
     spiedini di pollo e peperoni, insalata di polpo e patate.
   - Dolci: mele al forno con noci, banana bread integrale, mousse di yogurt
     greco e cacao, cheesecake allo yogurt in barattolo con fragole, gelato
     di banana e cacao, biscotti di avena e banana, crumble di pere e avena,
     budino di semi di chia al cacao.
3. **«Sano»**: «Sì, queste regole», solo per scriverle, mai scritte
   nell'app: per porzione al massimo 600 kcal per primi e secondi e 300 per
   i dolci; niente fritto; al massimo 10 g di olio d'oliva; dolci senza
   zucchero bianco (al massimo 10 g di miele o sciroppo d'acero); integrali
   dove si può. Nell'app nessuna scritta «sano» o «dieta» (MuW dà stime).
   Le 24 stanno tutte dentro: primi 341–528 kcal, secondi 304–497, dolci
   161–261.
4. **Nomi dei gruppi** nelle 5 lingue: «Sì, vanno bene». EN First courses,
   Main courses, Desserts; IT Primi, Secondi, Dolci; FR Premiers plats,
   Plats principaux, Desserts; DE Erste Gänge, Hauptgerichte, Desserts; ES
   Primeros platos, Segundos platos, Postres. Colazione e Spuntini come oggi.
5. **Nomi delle 24 ricette** nelle 5 lingue: «Sì, vanno bene».

Non chiesto perché già deciso: i valori nutrizionali vengono dalla tabella
dell'app (USDA, ADR-0397), come per le 12 di oggi.

Deciso dall'agente su delega dell'utente: chiavi dei gruppi `first`,
`second`, `desserts`; «Aggiungi un ingrediente» dalla scheda apre il pasto
pranzo per primi e secondi, spuntini per i dolci (`MEAL_OF`); traduzioni
dei passi in francese, tedesco e spagnolo scritte da MuW come per la parte L.

## File toccati (lista approvata dal Coordinatore il 2026-12-05)

- `apps/mobile/src/nutrition/recipes.ts`, `recipes.test.ts`
- `apps/mobile/src/nutrition/recipeTexts/{it,fr,de,es}.ts`
- `apps/mobile/src/nutrition/DishFigure.tsx`
- `apps/mobile/src/nutrition/RecipesView.tsx`, `RecipesView.test.tsx`
- `apps/mobile/src/nutrition/RecipeSheet.tsx`
- `apps/mobile/src/i18n/{it,fr,de,es}.ts`: «Lunch and dinner» tolto dove
  stava, i tre nomi nuovi in un blocco «TASK-563» accanto a quello della
  parte L

## Com'è uscita

- **#2046** (branch `feat/TASK-563-more-recipes`, 6cc19861, 14 file della
  lista): gruppi `breakfast`, `first`, `second`, `desserts`, `snacks`; le 24
  ricette coi testi in 4 lingue e il loro aspetto; un test controlla le
  regole leggere di ognuna (kcal, olio, miele/acero, niente zucchero).
- Nei passi inglesi nessuna parola «light» (anche «lightly»): il test dei
  testi la rifiuta come parola da dieta.
- Foto dal simulatore (iPhone 17, app in italiano) in
  `out/TASK-563/shots/` nella copia principale: approvate dall'utente il
  2026-12-05 («Sì, vanno bene»).

## Resta

- OTA: la chiede il Coordinatore all'utente.
- Prova sul telefono: le cinque sezioni e una ricetta nuova.
- TASK-564 mette la sezione «Ricette degli utenti» sotto la lista.

## Registro

- 2026-12-05: parte 0 chiusa con l'utente; numero dal Coordinatore (fork 4).
- 2026-12-05: sì dell'utente ai nomi (gruppi e 24 ricette, 5 lingue) e alle
  foto; #2046 armata dal Coordinatore a 6cc19861.
