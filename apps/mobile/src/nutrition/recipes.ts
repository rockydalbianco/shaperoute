/**
 * The recipes of MuW (TASK-489 part L, ADR-0397): home dishes written by
 * MuW, not by a chef (the user's choice, «Sì, le scrive MuW»). Twelve came
 * first; TASK-563 added twenty-four and split lunch and dinner into first
 * courses, main courses and desserts, as an Italian menu does (the user's
 * words, «dividi in primi secondi dolci»). The twenty-four keep to light
 * home cooking: at most 600 kcal a serving for a first or main course and
 * 300 for a dessert, nothing fried, at most 10 g of olive oil and 10 g of
 * honey or maple syrup a serving, no white sugar. These are MuW's rules
 * for writing them, not advice: the app never calls a dish healthy.
 * A recipe is foods of the app's table with their grams, for all its
 * servings, and the steps to make it: no number of calories is written
 * here. The app counts them from the table, as it counts a day of the
 * diary (recipeMath.ts), and they change when the user changes the grams.
 *
 * Salt, herbs and spices are only in the steps and are not counted; the
 * steps never name the grams, because the recipe can be changed. The name
 * and steps here are in English, the app's text; the other languages are
 * in recipeTexts/.
 */

/** The groups of the list, in the order they are shown. The twelve first
 * recipes kept their ids when «main» was split, so the versions users
 * changed (ownRecipes.ts, by id) stay theirs. */
export const RECIPE_GROUPS = [
  "breakfast",
  "first",
  "second",
  "desserts",
  "snacks",
] as const;

export type RecipeGroup = (typeof RECIPE_GROUPS)[number];

/** So many grams of a food of the table, by its key (foodTable.ts). */
export type RecipeIngredient = {
  readonly key: string;
  /** Whole grams, for all the servings of the recipe. */
  readonly grams: number;
};

export type Recipe = {
  /** Its name among the recipes, kept with the user's version of it. */
  readonly id: string;
  readonly group: RecipeGroup;
  /** How many the ingredients are for. */
  readonly servings: number;
  /** Minutes of preparation and of cooking; 0 for a dish not cooked. */
  readonly prepMin: number;
  readonly cookMin: number;
  readonly ingredients: readonly RecipeIngredient[];
  readonly name: string;
  readonly steps: readonly string[];
};

export const RECIPES: readonly Recipe[] = [
  {
    id: "porridge-banana-walnuts",
    group: "breakfast",
    servings: 1,
    prepMin: 2,
    cookMin: 8,
    ingredients: [
      { key: "usda-173904", grams: 50 }, // Rolled oats
      { key: "usda-171267", grams: 250 }, // Milk, semi-skimmed
      { key: "usda-173944", grams: 100 }, // Banana
      { key: "usda-170187", grams: 15 }, // Walnuts
      { key: "usda-169640", grams: 10 }, // Honey
    ],
    name: "Porridge with banana and walnuts",
    steps: [
      "Put the oats and the milk in a small pan with a pinch of salt.",
      "Bring to a gentle boil and cook over low heat, stirring, until the porridge is creamy.",
      "Pour into a bowl and top with the sliced banana, the chopped walnuts and the honey.",
    ],
  },
  {
    id: "greek-yogurt-berries-granola",
    group: "breakfast",
    servings: 1,
    prepMin: 5,
    cookMin: 0,
    ingredients: [
      { key: "usda-171304", grams: 170 }, // Greek yogurt, whole
      { key: "usda-171711", grams: 60 }, // Blueberries
      { key: "usda-167755", grams: 60 }, // Raspberries
      { key: "usda-171646", grams: 40 }, // Granola
      { key: "usda-169640", grams: 10 }, // Honey
    ],
    name: "Greek yogurt with berries and granola",
    steps: [
      "Put the yogurt in a bowl.",
      "Wash and dry the berries and arrange them on the yogurt.",
      "Add the granola at the last moment, so that it stays crunchy, and finish with a drizzle of honey.",
    ],
  },
  {
    id: "scrambled-eggs-wholemeal-toast",
    group: "breakfast",
    servings: 1,
    prepMin: 3,
    cookMin: 5,
    ingredients: [
      { key: "usda-171287", grams: 120 }, // Egg
      { key: "usda-173430", grams: 10 }, // Butter
      { key: "usda-172688", grams: 60 }, // Bread, whole-wheat
      { key: "usda-170457", grams: 100 }, // Tomato
    ],
    name: "Scrambled eggs on wholemeal toast",
    steps: [
      "Beat the eggs in a bowl with a pinch of salt.",
      "Melt the butter in a pan over low heat, pour in the eggs and stir gently until creamy: take them off the heat before they dry out.",
      "Toast the bread, put the eggs on it with a grind of pepper and serve with the sliced tomato.",
    ],
  },
  {
    id: "pasta-tomato",
    group: "first",
    servings: 2,
    prepMin: 5,
    cookMin: 15,
    ingredients: [
      { key: "usda-169736", grams: 160 }, // Pasta, dry
      { key: "usda-170460", grams: 300 }, // Tomato puree
      { key: "usda-171413", grams: 15 }, // Olive oil
      { key: "usda-170848", grams: 20 }, // Parmesan
      { key: "usda-169230", grams: 5 }, // Garlic
    ],
    name: "Pasta with tomato sauce",
    steps: [
      "Warm the oil in a pan with the crushed garlic over low heat for a minute.",
      "Add the tomato passata and a pinch of salt. Let it simmer for about ten minutes.",
      "Meanwhile cook the pasta in salted boiling water and drain it al dente, keeping a little of the cooking water.",
      "Take out the garlic, toss the pasta in the sauce with a spoonful of its water and serve with the Parmesan and a few basil leaves.",
    ],
  },
  {
    id: "rice-salad",
    group: "first",
    servings: 2,
    prepMin: 15,
    cookMin: 15,
    ingredients: [
      { key: "usda-168877", grams: 140 }, // Rice, white, raw
      { key: "usda-173709", grams: 100 }, // Tuna, canned in water
      { key: "usda-170420", grams: 80 }, // Peas, cooked
      { key: "usda-169214", grams: 60 }, // Sweet corn, canned
      { key: "usda-173424", grams: 60 }, // Egg, hard-boiled
      { key: "usda-169096", grams: 30 }, // Olives, green
      { key: "usda-171413", grams: 15 }, // Olive oil
    ],
    name: "Rice salad",
    steps: [
      "Cook the rice in salted boiling water, drain it al dente and rinse it under cold water to stop the cooking.",
      "Drain the tuna and the sweetcorn. Cut the boiled egg into wedges and slice the olives.",
      "Mix everything in a bowl with the peas, the oil and a pinch of salt.",
      "Leave it in the fridge for at least half an hour before serving.",
    ],
  },
  {
    id: "lentil-soup",
    group: "first",
    servings: 2,
    prepMin: 10,
    cookMin: 30,
    ingredients: [
      { key: "usda-172420", grams: 140 }, // Lentils, raw
      { key: "usda-170393", grams: 80 }, // Carrot
      { key: "usda-169988", grams: 50 }, // Celery
      { key: "usda-170000", grams: 60 }, // Onion
      { key: "usda-170460", grams: 150 }, // Tomato puree
      { key: "usda-171413", grams: 15 }, // Olive oil
      { key: "usda-174913", grams: 60 }, // Bread, Italian
    ],
    name: "Lentil soup",
    steps: [
      "Chop the onion, carrot and celery and soften them in the oil in a pot over low heat for five minutes.",
      "Add the rinsed lentils (small ones need no soaking), the tomato passata and enough water to cover them by two fingers.",
      "Cook with the lid on for about twenty-five minutes, until the lentils are tender. Add hot water if needed and salt only at the end.",
      "Serve with the toasted bread and, if you like, rosemary or bay leaf.",
    ],
  },
  {
    id: "couscous-chickpeas-vegetables",
    group: "first",
    servings: 2,
    prepMin: 10,
    cookMin: 10,
    ingredients: [
      { key: "usda-169699", grams: 140 }, // Couscous, dry
      { key: "usda-173757", grams: 200 }, // Chickpeas, cooked
      { key: "usda-169291", grams: 150 }, // Zucchini
      { key: "usda-170108", grams: 150 }, // Bell pepper, red
      { key: "usda-170393", grams: 80 }, // Carrot
      { key: "usda-171413", grams: 20 }, // Olive oil
    ],
    name: "Couscous with chickpeas and vegetables",
    steps: [
      "Dice the courgettes, pepper and carrot and sauté them in a pan with half the oil for about eight minutes: they should stay crisp. Salt them.",
      "Add the drained chickpeas and heat for two minutes.",
      "Pour the same volume of salted boiling water over the couscous, cover and leave it to swell for five minutes. Then fluff it with a fork and the rest of the oil.",
      "Mix the vegetables and chickpeas into the couscous. Mint or parsley to taste.",
    ],
  },
  {
    id: "wholemeal-pasta-courgettes-prawns",
    group: "first",
    servings: 2,
    prepMin: 10,
    cookMin: 15,
    ingredients: [
      { key: "usda-169738", grams: 160 }, // Whole-wheat pasta, dry
      { key: "usda-169291", grams: 300 }, // Zucchini
      { key: "usda-175179", grams: 200 }, // Shrimp, raw
      { key: "usda-171413", grams: 15 }, // Olive oil
      { key: "usda-169230", grams: 5 }, // Garlic
      { key: "usda-167746", grams: 20 }, // Lemon
    ],
    name: "Wholemeal pasta with courgettes and prawns",
    steps: [
      "Cut the courgettes into small cubes. Peel the prawns and remove the dark thread along the back.",
      "Warm the oil with the crushed garlic in a large pan, add the courgettes and cook over medium heat for about eight minutes. Salt them.",
      "Meanwhile cook the pasta in salted boiling water and drain it al dente, keeping a little of the cooking water.",
      "Add the prawns to the courgettes for two or three minutes, until pink. Take out the garlic, toss in the pasta with a spoonful of its water and finish with the lemon zest and juice.",
    ],
  },
  {
    id: "pasta-chickpeas",
    group: "first",
    servings: 2,
    prepMin: 5,
    cookMin: 25,
    ingredients: [
      { key: "usda-169736", grams: 120 }, // Pasta, dry
      { key: "usda-173757", grams: 240 }, // Chickpeas, cooked
      { key: "usda-170460", grams: 150 }, // Tomato puree
      { key: "usda-170000", grams: 50 }, // Onion
      { key: "usda-169230", grams: 5 }, // Garlic
      { key: "usda-171413", grams: 15 }, // Olive oil
    ],
    name: "Pasta and chickpeas",
    steps: [
      "Chop the onion and soften it in the oil with the crushed garlic and a sprig of rosemary in a pot over low heat.",
      "Add the drained chickpeas and the tomato passata, cover with hot water and cook for ten minutes. Blend a ladle of it and stir it back in.",
      "Add the pasta and cook it in the soup, stirring often and adding hot water if needed, for the time on its packet.",
      "Salt at the end, take out the rosemary and garlic and let it rest for a couple of minutes before serving.",
    ],
  },
  {
    id: "minestrone",
    group: "first",
    servings: 4,
    prepMin: 20,
    cookMin: 40,
    ingredients: [
      { key: "usda-170026", grams: 200 }, // Potato
      { key: "usda-170393", grams: 150 }, // Carrot
      { key: "usda-169988", grams: 100 }, // Celery
      { key: "usda-170000", grams: 80 }, // Onion
      { key: "usda-169291", grams: 200 }, // Zucchini
      { key: "usda-169961", grams: 150 }, // Green beans
      { key: "usda-175200", grams: 240 }, // Pinto beans, cooked
      { key: "usda-170460", grams: 200 }, // Tomato puree
      { key: "usda-169738", grams: 120 }, // Whole-wheat pasta, dry
      { key: "usda-171413", grams: 30 }, // Olive oil
    ],
    name: "Vegetable minestrone",
    steps: [
      "Dice the onion, carrot, celery, potatoes and courgettes. Cut the green beans into short pieces.",
      "Soften the onion, carrot and celery in half the oil in a large pot for five minutes.",
      "Add the other vegetables, the tomato passata and enough water to cover them well. Cook with the lid on for about twenty-five minutes.",
      "Add the drained beans and the pasta and cook until the pasta is done. Salt, and serve with the rest of the oil, raw.",
    ],
  },
  {
    id: "mushroom-risotto",
    group: "first",
    servings: 2,
    prepMin: 10,
    cookMin: 25,
    ingredients: [
      { key: "usda-168877", grams: 160 }, // Rice, white, raw
      { key: "usda-169251", grams: 300 }, // Mushrooms
      { key: "usda-170000", grams: 50 }, // Onion
      { key: "usda-170848", grams: 20 }, // Parmesan
      { key: "usda-171413", grams: 15 }, // Olive oil
    ],
    name: "Mushroom risotto",
    steps: [
      "Keep a pot of water with a little salt hot on the stove. Clean the mushrooms with a damp cloth and slice them.",
      "Soften the chopped onion in the oil, add the mushrooms and cook them over high heat for five minutes.",
      "Add the rice and toast it for a minute, stirring. Then add the hot water a ladle at a time, waiting until it is absorbed, for about eighteen minutes.",
      "Off the heat, stir in the Parmesan and chopped parsley. Leave it covered for a minute before serving.",
    ],
  },
  {
    id: "barley-salad-feta",
    group: "first",
    servings: 2,
    prepMin: 15,
    cookMin: 30,
    ingredients: [
      { key: "usda-170284", grams: 140 }, // Barley, raw
      { key: "usda-170457", grams: 200 }, // Tomato
      { key: "usda-168409", grams: 150 }, // Cucumber
      { key: "usda-173420", grams: 80 }, // Feta
      { key: "usda-169094", grams: 30 }, // Olives, black
      { key: "usda-171413", grams: 15 }, // Olive oil
    ],
    name: "Barley salad with feta and vegetables",
    steps: [
      "Cook the pearl barley in salted boiling water for about thirty minutes, drain it and let it cool.",
      "Dice the tomatoes, the cucumber and the feta, and halve the olives.",
      "Mix everything with the barley, the oil, a pinch of oregano and a little salt: the feta is already salty.",
      "It keeps well in the fridge for a day: take it out a little before eating.",
    ],
  },
  {
    id: "pumpkin-soup",
    group: "first",
    servings: 2,
    prepMin: 15,
    cookMin: 25,
    ingredients: [
      { key: "usda-168448", grams: 600 }, // Pumpkin
      { key: "usda-170026", grams: 200 }, // Potato
      { key: "usda-170000", grams: 80 }, // Onion
      { key: "usda-171413", grams: 15 }, // Olive oil
      { key: "usda-172688", grams: 60 }, // Bread, whole-wheat
      { key: "usda-170556", grams: 10 }, // Pumpkin seeds
    ],
    name: "Pumpkin soup",
    steps: [
      "Peel the pumpkin and the potatoes and cut them into pieces. Slice the onion.",
      "Soften the onion in the oil in a pot, add the pumpkin and potatoes and cover them with water just to the top.",
      "Cook with the lid on for about twenty minutes, until soft, then blend until smooth. Salt, and add hot water if it is too thick.",
      "Serve with the toasted bread in cubes, the pumpkin seeds and a grind of pepper.",
    ],
  },
  {
    id: "wholemeal-pasta-broccoli-anchovies",
    group: "first",
    servings: 2,
    prepMin: 10,
    cookMin: 15,
    ingredients: [
      { key: "usda-169738", grams: 160 }, // Whole-wheat pasta, dry
      { key: "usda-170379", grams: 400 }, // Broccoli
      { key: "usda-174183", grams: 20 }, // Anchovies, canned in oil
      { key: "usda-169230", grams: 5 }, // Garlic
      { key: "usda-171413", grams: 15 }, // Olive oil
    ],
    name: "Wholemeal pasta with broccoli and anchovies",
    steps: [
      "Cut the broccoli into small florets and boil them in salted water for four minutes. Then add the pasta to the same water.",
      "Meanwhile warm the oil with the garlic, a little chilli if you like and the anchovies, which melt in a minute over low heat.",
      "Drain pasta and broccoli al dente, keeping a little of the water.",
      "Toss them in the pan with a spoonful of the water until the broccoli turns creamy. Taste before adding salt.",
    ],
  },
  {
    id: "spaghetti-clams",
    group: "first",
    servings: 2,
    prepMin: 15,
    cookMin: 15,
    ingredients: [
      { key: "usda-169736", grams: 160 }, // Pasta, dry
      { key: "usda-174214", grams: 150 }, // Clams, raw
      { key: "usda-169230", grams: 5 }, // Garlic
      { key: "usda-171413", grams: 15 }, // Olive oil
    ],
    name: "Spaghetti with clams",
    steps: [
      "Leave the clams in cold salted water for an hour, so they let go of their sand, then rinse them.",
      "Warm the oil with the garlic in a large pan, add the clams, cover and cook over high heat until they open. Throw away any that stay closed.",
      "Cook the spaghetti in water with a little salt and drain them two minutes early.",
      "Finish cooking them in the pan with the clams and their juice, then add chopped parsley and serve.",
    ],
  },
  {
    id: "chicken-rice-broccoli",
    group: "second",
    servings: 2,
    prepMin: 10,
    cookMin: 20,
    ingredients: [
      { key: "usda-171077", grams: 250 }, // Chicken breast, raw
      { key: "usda-168877", grams: 140 }, // Rice, white, raw
      { key: "usda-170379", grams: 300 }, // Broccoli
      { key: "usda-171413", grams: 15 }, // Olive oil
      { key: "usda-167746", grams: 20 }, // Lemon
    ],
    name: "Chicken with rice and broccoli",
    steps: [
      "Cook the rice in salted boiling water and drain it.",
      "Cut the broccoli into florets and steam or boil them for five or six minutes: they should stay green and firm.",
      "Cut the chicken into strips, salt it and cook it in a pan with half the oil over high heat, until golden outside and cooked through.",
      "Put rice, broccoli and chicken on the plate. Dress with the rest of the oil and the lemon juice.",
    ],
  },
  {
    id: "salmon-potatoes-green-beans",
    group: "second",
    servings: 2,
    prepMin: 10,
    cookMin: 25,
    ingredients: [
      { key: "usda-175167", grams: 250 }, // Salmon, raw
      { key: "usda-170026", grams: 400 }, // Potato
      { key: "usda-169961", grams: 250 }, // Green beans
      { key: "usda-171413", grams: 15 }, // Olive oil
      { key: "usda-167746", grams: 20 }, // Lemon
    ],
    name: "Salmon with potatoes and green beans",
    steps: [
      "Peel the potatoes, cut them into pieces and boil them in salted water for about fifteen minutes. For the last six or seven minutes add the trimmed green beans.",
      "Meanwhile salt the salmon and cook it in a non-stick pan, skin side first, three or four minutes a side.",
      "Drain the potatoes and green beans and dress them with the oil.",
      "Serve the salmon with the vegetables and the lemon juice.",
    ],
  },
  {
    id: "courgette-frittata",
    group: "second",
    servings: 2,
    prepMin: 10,
    cookMin: 15,
    ingredients: [
      { key: "usda-171287", grams: 240 }, // Egg
      { key: "usda-169291", grams: 300 }, // Zucchini
      { key: "usda-170000", grams: 40 }, // Onion
      { key: "usda-170848", grams: 30 }, // Parmesan
      { key: "usda-171413", grams: 15 }, // Olive oil
    ],
    name: "Courgette frittata",
    steps: [
      "Slice the courgettes thinly and the onion finely. Cook them in a pan with the oil for eight to ten minutes, until soft, and salt them.",
      "Beat the eggs with the Parmesan, a pinch of salt and pepper.",
      "Pour the eggs over the courgettes, lower the heat, cover and cook for five minutes.",
      "Turn the frittata over with the help of a plate and cook for two or three more minutes.",
    ],
  },
  {
    id: "caprese-bread",
    group: "second",
    servings: 2,
    prepMin: 10,
    cookMin: 0,
    ingredients: [
      { key: "usda-170845", grams: 250 }, // Mozzarella
      { key: "usda-170457", grams: 400 }, // Tomato
      { key: "usda-171413", grams: 20 }, // Olive oil
      { key: "usda-174913", grams: 100 }, // Bread, Italian
    ],
    name: "Caprese with bread",
    steps: [
      "Slice the tomatoes and the mozzarella to the same thickness.",
      "Alternate them on a plate.",
      "Dress with the oil, a pinch of salt and basil leaves.",
      "Serve with the bread.",
    ],
  },
  {
    id: "baked-cod-tomatoes-olives",
    group: "second",
    servings: 2,
    prepMin: 10,
    cookMin: 20,
    ingredients: [
      { key: "usda-171955", grams: 300 }, // Cod, raw
      { key: "usda-170457", grams: 300 }, // Tomato
      { key: "usda-169094", grams: 30 }, // Olives, black
      { key: "usda-171413", grams: 15 }, // Olive oil
      { key: "usda-172688", grams: 60 }, // Bread, whole-wheat
    ],
    name: "Baked cod with tomatoes and olives",
    steps: [
      "Heat the oven to 200 °C. Cut the tomatoes into pieces and put them in a baking dish with the olives, half the oil and a pinch of salt.",
      "Lay the cod fillets on top, salt them a little and drizzle with the rest of the oil.",
      "Bake for fifteen to twenty minutes, until the fish flakes easily.",
      "Finish with parsley or basil and serve with the bread.",
    ],
  },
  {
    id: "lemon-turkey-salad",
    group: "second",
    servings: 2,
    prepMin: 10,
    cookMin: 10,
    ingredients: [
      { key: "usda-171098", grams: 300 }, // Turkey breast, raw
      { key: "usda-168894", grams: 20 }, // Wheat flour
      { key: "usda-167746", grams: 40 }, // Lemon
      { key: "usda-171413", grams: 15 }, // Olive oil
      { key: "usda-169249", grams: 150 }, // Lettuce
      { key: "usda-170457", grams: 200 }, // Tomato
    ],
    name: "Lemon turkey with salad",
    steps: [
      "Beat the turkey slices thin, salt them and dust them thinly with the flour.",
      "Cook them in a pan with two thirds of the oil over high heat, two minutes a side.",
      "Add the lemon juice and a spoonful of water and let it thicken into a smooth sauce for a minute.",
      "Serve with the lettuce and sliced tomatoes, dressed with the rest of the oil.",
    ],
  },
  {
    id: "tofu-vegetable-stir-fry",
    group: "second",
    servings: 2,
    prepMin: 15,
    cookMin: 10,
    ingredients: [
      { key: "usda-172475", grams: 300 }, // Tofu
      { key: "usda-170108", grams: 150 }, // Bell pepper, red
      { key: "usda-169291", grams: 150 }, // Zucchini
      { key: "usda-170379", grams: 150 }, // Broccoli
      { key: "usda-170393", grams: 100 }, // Carrot
      { key: "usda-174277", grams: 20 }, // Soy sauce
      { key: "usda-171413", grams: 15 }, // Olive oil
    ],
    name: "Tofu stir-fry with vegetables",
    steps: [
      "Pat the tofu dry and cut it into cubes. Cut the vegetables into thin strips and the broccoli into small florets.",
      "Brown the tofu in a large pan with half the oil over high heat, then set it aside.",
      "In the same pan cook the vegetables with the rest of the oil for five or six minutes, stirring: they should stay crunchy. Grated ginger to taste.",
      "Put the tofu back, add the soy sauce, toss for a minute and serve.",
    ],
  },
  {
    id: "sea-bass-papillote-potatoes",
    group: "second",
    servings: 2,
    prepMin: 15,
    cookMin: 30,
    ingredients: [
      { key: "usda-175142", grams: 300 }, // Sea bass, raw
      { key: "usda-170026", grams: 400 }, // Potato
      { key: "usda-170457", grams: 150 }, // Tomato
      { key: "usda-171413", grams: 20 }, // Olive oil
      { key: "usda-167746", grams: 20 }, // Lemon
    ],
    name: "Sea bass in a parcel with potatoes",
    steps: [
      "Heat the oven to 200 °C. Slice the potatoes thinly, toss them with half the oil and a pinch of salt and bake them for fifteen minutes.",
      "On two sheets of baking paper lay the sea bass fillets with the tomatoes in pieces, slices of lemon, salt and the rest of the oil.",
      "Close the paper into parcels, put them in the oven next to the potatoes and bake for fifteen more minutes.",
      "Open the parcels at the table, with the potatoes beside them.",
    ],
  },
  {
    id: "tagliata-rocket-parmesan",
    group: "second",
    servings: 2,
    prepMin: 5,
    cookMin: 10,
    ingredients: [
      { key: "usda-168726", grams: 300 }, // Beef steak, raw
      { key: "usda-169387", grams: 80 }, // Arugula
      { key: "usda-170848", grams: 20 }, // Parmesan
      { key: "usda-171413", grams: 10 }, // Olive oil
      { key: "usda-172241", grams: 10 }, // Balsamic vinegar
      { key: "usda-170457", grams: 200 }, // Tomato
    ],
    name: "Sliced steak with rocket and Parmesan",
    steps: [
      "Take the steak out of the fridge half an hour before. Heat a griddle or a heavy pan until very hot.",
      "Cook the steak three or four minutes a side, then let it rest on a board for five minutes.",
      "Spread the rocket and the halved tomatoes on the plates.",
      "Slice the steak, lay it on the rocket and finish with salt, the oil, the balsamic vinegar and Parmesan shavings.",
    ],
  },
  {
    id: "eggs-tomato-wholemeal-bread",
    group: "second",
    servings: 2,
    prepMin: 5,
    cookMin: 20,
    ingredients: [
      { key: "usda-171287", grams: 240 }, // Egg
      { key: "usda-170460", grams: 400 }, // Tomato puree
      { key: "usda-170000", grams: 50 }, // Onion
      { key: "usda-171413", grams: 15 }, // Olive oil
      { key: "usda-172688", grams: 120 }, // Bread, whole-wheat
    ],
    name: "Eggs in tomato sauce with wholemeal bread",
    steps: [
      "Soften the chopped onion in the oil in a wide pan, add the tomato passata and a pinch of salt and simmer for ten minutes.",
      "Make four hollows in the sauce with a spoon and break an egg into each.",
      "Cover and cook over low heat for six to eight minutes, until the whites are set and the yolks still soft.",
      "Finish with basil and pepper and serve with the toasted bread.",
    ],
  },
  {
    id: "chicken-pepper-skewers",
    group: "second",
    servings: 2,
    prepMin: 20,
    cookMin: 15,
    ingredients: [
      { key: "usda-171077", grams: 300 }, // Chicken breast, raw
      { key: "usda-170108", grams: 150 }, // Bell pepper, red
      { key: "usda-170427", grams: 150 }, // Bell pepper, green
      { key: "usda-170000", grams: 100 }, // Onion
      { key: "usda-171413", grams: 15 }, // Olive oil
      { key: "usda-167746", grams: 20 }, // Lemon
    ],
    name: "Chicken and pepper skewers",
    steps: [
      "Cut the chicken, the peppers and the onion into pieces of the same size.",
      "Mix them with the oil, the lemon juice, salt and rosemary or oregano and leave them for at least fifteen minutes.",
      "Thread them on skewers, alternating chicken and vegetables.",
      "Cook them on a hot griddle or under the oven grill for twelve to fifteen minutes, turning them, until the chicken is cooked through.",
    ],
  },
  {
    id: "octopus-potato-salad",
    group: "second",
    servings: 2,
    prepMin: 15,
    cookMin: 50,
    ingredients: [
      { key: "usda-174218", grams: 600 }, // Octopus, raw
      { key: "usda-170026", grams: 400 }, // Potato
      { key: "usda-169988", grams: 60 }, // Celery
      { key: "usda-171413", grams: 20 }, // Olive oil
      { key: "usda-167746", grams: 30 }, // Lemon
    ],
    name: "Octopus and potato salad",
    steps: [
      "Put the octopus in a pot of cold water with a bay leaf, bring to the boil and cook gently for forty to fifty minutes, until a fork goes in easily. Let it cool in its water.",
      "Meanwhile boil the potatoes in their skins, then peel them and cut them into pieces.",
      "Cut the octopus into pieces and the celery into thin slices.",
      "Mix everything with the oil, the lemon juice, parsley and a pinch of salt. Serve warm or at room temperature.",
    ],
  },
  {
    id: "baked-apples-walnuts",
    group: "desserts",
    servings: 4,
    prepMin: 10,
    cookMin: 35,
    ingredients: [
      { key: "usda-171688", grams: 800 }, // Apple
      { key: "usda-170187", grams: 30 }, // Walnuts
      { key: "usda-169640", grams: 20 }, // Honey
      { key: "usda-168165", grams: 30 }, // Raisins
    ],
    name: "Baked apples with walnuts",
    steps: [
      "Heat the oven to 180 °C. Wash the apples and take out the core from the top, leaving the bottom closed.",
      "Fill them with the chopped walnuts, the raisins and a pinch of cinnamon.",
      "Put them in a baking dish with two fingers of water and bake for thirty to thirty-five minutes, until soft.",
      "Serve them warm with the honey poured over.",
    ],
  },
  {
    id: "wholemeal-banana-bread",
    group: "desserts",
    servings: 10,
    prepMin: 15,
    cookMin: 50,
    ingredients: [
      { key: "usda-173944", grams: 350 }, // Banana
      { key: "usda-168893", grams: 200 }, // Whole-wheat flour
      { key: "usda-171287", grams: 120 }, // Egg
      { key: "usda-170894", grams: 100 }, // Greek yogurt, nonfat
      { key: "usda-171413", grams: 40 }, // Olive oil
      { key: "usda-170187", grams: 40 }, // Walnuts
    ],
    name: "Wholemeal banana bread",
    steps: [
      "Heat the oven to 180 °C and line a loaf tin with baking paper.",
      "Mash the ripe bananas with a fork, then beat in the eggs, the yogurt and the oil: the bananas are all the sweetness it needs.",
      "Stir in the flour with a sachet of baking powder, a pinch of salt and cinnamon, then the chopped walnuts.",
      "Pour into the tin and bake for about fifty minutes, until a skewer comes out dry. Let it cool before slicing.",
    ],
  },
  {
    id: "greek-yogurt-cocoa-mousse",
    group: "desserts",
    servings: 2,
    prepMin: 5,
    cookMin: 0,
    ingredients: [
      { key: "usda-170894", grams: 300 }, // Greek yogurt, nonfat
      { key: "usda-169593", grams: 15 }, // Cocoa powder
      { key: "usda-169640", grams: 20 }, // Honey
      { key: "usda-170273", grams: 10 }, // Dark chocolate
      { key: "usda-167755", grams: 60 }, // Raspberries
    ],
    name: "Greek yogurt and cocoa mousse",
    steps: [
      "Whisk the yogurt with the cocoa and the honey until smooth and even in colour.",
      "Spoon it into two glasses and leave it in the fridge for at least half an hour.",
      "Before serving, grate the dark chocolate over it and add the raspberries.",
    ],
  },
  {
    id: "yogurt-cheesecake-jar",
    group: "desserts",
    servings: 2,
    prepMin: 10,
    cookMin: 0,
    ingredients: [
      { key: "usda-170894", grams: 200 }, // Greek yogurt, nonfat
      { key: "usda-170851", grams: 100 }, // Ricotta
      { key: "usda-174977", grams: 30 }, // Melba toast
      { key: "usda-167762", grams: 200 }, // Strawberries
      { key: "usda-169640", grams: 20 }, // Honey
    ],
    name: "Yogurt cheesecake in a jar with strawberries",
    steps: [
      "Crumble the toast into the bottom of two jars or glasses.",
      "Whisk the yogurt with the ricotta, the honey and a little grated lemon zest until creamy, and spoon it over the crumbs.",
      "Wash and cut the strawberries and lay them on top.",
      "Leave it in the fridge for at least an hour, so the bottom softens a little.",
    ],
  },
  {
    id: "banana-cocoa-nice-cream",
    group: "desserts",
    servings: 2,
    prepMin: 5,
    cookMin: 0,
    ingredients: [
      { key: "usda-173944", grams: 300 }, // Banana
      { key: "usda-169593", grams: 10 }, // Cocoa powder
      { key: "usda-171267", grams: 50 }, // Milk, semi-skimmed
      { key: "usda-170567", grams: 10 }, // Almonds
    ],
    name: "Banana and cocoa ice cream",
    steps: [
      "Peel the bananas, slice them and freeze them for at least four hours, or overnight.",
      "Blend the frozen slices with the cocoa and the milk, stopping now and then to scrape the sides, until it looks like soft ice cream.",
      "Serve at once with the chopped almonds, or put it back in the freezer for half an hour if you like it firmer.",
    ],
  },
  {
    id: "oat-banana-cookies",
    group: "desserts",
    servings: 6,
    prepMin: 10,
    cookMin: 15,
    ingredients: [
      { key: "usda-173904", grams: 160 }, // Rolled oats
      { key: "usda-173944", grams: 200 }, // Banana
      { key: "usda-170273", grams: 30 }, // Dark chocolate
    ],
    name: "Oat and banana cookies",
    steps: [
      "Heat the oven to 180 °C and line a tray with baking paper.",
      "Mash the ripe bananas, then mix in the oats, the chopped chocolate and a pinch of cinnamon. Leave it for five minutes.",
      "Make twelve balls with wet hands, put them on the tray and flatten them a little.",
      "Bake for twelve to fifteen minutes, until golden at the edges. They firm up as they cool.",
    ],
  },
  {
    id: "pear-oat-crumble",
    group: "desserts",
    servings: 4,
    prepMin: 15,
    cookMin: 30,
    ingredients: [
      { key: "usda-169118", grams: 600 }, // Pear
      { key: "usda-167746", grams: 10 }, // Lemon
      { key: "usda-173904", grams: 80 }, // Rolled oats
      { key: "usda-170567", grams: 30 }, // Almonds
      { key: "usda-173430", grams: 20 }, // Butter
      { key: "usda-169661", grams: 30 }, // Maple syrup
    ],
    name: "Pear and oat crumble",
    steps: [
      "Heat the oven to 180 °C. Peel and dice the pears, toss them with the lemon juice and a pinch of cinnamon and put them in a baking dish.",
      "Rub the oats, the chopped almonds, the soft butter and the maple syrup together with your fingers until crumbly.",
      "Scatter the crumble over the pears.",
      "Bake for about thirty minutes, until golden on top. Good warm or cold.",
    ],
  },
  {
    id: "chia-cocoa-pudding",
    group: "desserts",
    servings: 2,
    prepMin: 5,
    cookMin: 0,
    ingredients: [
      { key: "usda-170554", grams: 40 }, // Chia seeds
      { key: "usda-171267", grams: 300 }, // Milk, semi-skimmed
      { key: "usda-169593", grams: 10 }, // Cocoa powder
      { key: "usda-169640", grams: 15 }, // Honey
      { key: "usda-167762", grams: 100 }, // Strawberries
    ],
    name: "Chia and cocoa pudding",
    steps: [
      "Whisk the milk with the cocoa and the honey, then stir in the chia seeds.",
      "Stir again after ten minutes, so they do not stick together, and leave it in the fridge for at least four hours, or overnight.",
      "Serve in glasses with the strawberries cut into pieces.",
    ],
  },
  {
    id: "hummus-pita-carrots",
    group: "snacks",
    servings: 4,
    prepMin: 10,
    cookMin: 0,
    ingredients: [
      { key: "usda-173757", grams: 240 }, // Chickpeas, cooked
      { key: "usda-170189", grams: 30 }, // Tahini
      { key: "usda-171413", grams: 15 }, // Olive oil
      { key: "usda-167746", grams: 30 }, // Lemon
      { key: "usda-169230", grams: 3 }, // Garlic
      { key: "usda-174915", grams: 120 }, // Pita bread
      { key: "usda-170393", grams: 200 }, // Carrot
    ],
    name: "Hummus with pita bread and carrots",
    steps: [
      "Blend the drained chickpeas with the tahini, the lemon juice, the garlic, a pinch of salt and two or three spoonfuls of water, until smooth.",
      "Taste and adjust the salt and lemon.",
      "Pour into a bowl and finish with the oil and, if you like, paprika or cumin.",
      "Cut the carrots into sticks and the pita into wedges, and serve them with the hummus.",
    ],
  },
];

/** The recipe with `id`; null when there is none. */
export function recipeOf(id: string): Recipe | null {
  return RECIPES.find((recipe) => recipe.id === id) ?? null;
}
