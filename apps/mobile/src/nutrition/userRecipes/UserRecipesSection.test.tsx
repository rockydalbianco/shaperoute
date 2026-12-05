import list from "@shaperoute/shared-types/fixtures/community-recipes.json";
import myPost from "@shaperoute/shared-types/fixtures/my-recipe-post.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  CommunityRecipes as Listed,
  MyRecipePost,
  Session,
} from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { answers, apiError } from "../../account/testing";
import { saveLanguageChoice } from "../../i18n/language";
import type { MemoryDisk } from "../photo/memoryDisk";
import { tableFood } from "../recipeMath";
import { RecipesView } from "../RecipesView";
import { forgetNutrition } from "../useNutrition";
import type { MyRecipe } from "./myRecipes";
import { forgetPublishedRecipes, publishedOf } from "./publishedRecipes";
import { publishRecipe, type RecipeDoor } from "./publishRecipe";
import { forgetSavedRecipes, saveRecipe } from "./savedRecipes";
import {
  forgetMyRecipes,
  myRecipe,
  startMyRecipe,
  withNewPhotos,
  writeMyRecipe,
} from "./useMyRecipes";
import { SECTION_CARDS, UserRecipesSection } from "./UserRecipesSection";

// «Community recipes» under MuW's recipes (TASK-564 part C1, the user's
// choices 6 and 7): the invitation, the user's own recipes with what they
// say of MuW, the last recipes published, «See all», the saved copies.

jest.mock("./userRecipesOn", () => ({ USER_RECIPES_ON: true }));
jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);
jest.mock("../../social/DrawingReactions", () => ({ DrawingReactions: () => null }));
jest.mock("../../social/DrawingComments", () => ({ DrawingComments: () => null }));
jest.mock("../../social/ReportMenu", () => ({ ReportMenu: () => null }));

const disk = jest.requireMock<MemoryDisk>("expo-file-system");
const URL = "http://api";
const SESSION = session as Session;
const OWNER = SESSION.user.id;
const KEY = "rc5m8q2w7x3k";
const LIST = list as Listed;
const [RISOTTO, PORRIDGE] = LIST.recipes;
const LAST = { status: 200, body: { recipes: LIST.recipes, next: null } };
const NONE = { status: 200, body: { recipes: [], next: null } };
const POST = myPost as MyRecipePost;
const PASTA = tableFood("usda-169736")!;

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
    forgetMyRecipes();
    forgetPublishedRecipes();
    forgetSavedRecipes();
    forgetNutrition();
  });
  disk.files.clear();
});

function door(fetchFn: jest.Mock, more: Partial<RecipeDoor> = {}): RecipeDoor {
  return {
    baseUrl: URL,
    session: SESSION,
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
    readPhoto: async () => "QUJD",
    makeKey: () => KEY,
    ...more,
  };
}

function asked(fetchFn: jest.Mock): string[] {
  return fetchFn.mock.calls.map(
    ([url, init]: [string, RequestInit]) => `${init.method} ${url.replace(URL, "")}`,
  );
}

function written(): MyRecipe {
  const recipe: MyRecipe = {
    ...withNewPhotos(startMyRecipe("en"), ["QUJD"], 10).recipe,
    name: "Grandma's pasta",
    group: "first",
    ingredients: [{ key: PASTA.key, grams: 160 }],
    steps: ["Boil the pasta."],
  };
  writeMyRecipe(recipe);
  return recipe;
}

/** A recipe of the phone that is on MuW. */
async function onMuw(): Promise<MyRecipe> {
  const recipe = written();
  await publishRecipe(
    recipe,
    door(
      answers(
        { status: 200, body: { ...POST, published_at: null, photos: [] } },
        { status: 200, body: POST },
      ),
    ),
  );
  return recipe;
}

test("the invitation, in the words the user approved, and the three lines of the guide", async () => {
  await render(<UserRecipesSection door={door(answers(NONE))} />);
  expect(screen.getByRole("header", { name: "Community recipes" })).toBeOnTheScreen();
  expect(screen.getByTestId("user-recipes-invite")).toHaveTextContent(
    [
      "There's room for your recipe here.",
      "Share the dish you make best: a photo, the ingredients and the steps. We guide you one step at a time.",
      "Write your recipe",
      "1 · Take a photo of the dish",
      "2 · Choose the ingredients",
      "3 · Write how to make it",
    ].join(""),
  );
  expect(await screen.findByTestId("user-recipes-none")).toHaveTextContent(
    "No recipes yet. Be the first to publish one.",
  );
  expect(screen.queryByTestId("user-recipes-all")).toBeNull();
  // Nothing written yet: no list of one's own, no saved copies.
  expect(screen.queryByTestId("my-recipes")).toBeNull();
  expect(screen.queryByTestId("user-recipes-saved")).toBeNull();
});

test("in Italian the section speaks Italian", async () => {
  await act(async () => saveLanguageChoice("it"));
  await render(<UserRecipesSection door={door(answers(NONE))} />);
  expect(
    screen.getByRole("header", { name: "Ricette degli utenti" }),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("user-recipes-invite")).toHaveTextContent(
    /^Qui c'è posto per la tua ricetta\./,
  );
  expect(await screen.findByTestId("user-recipes-none")).toHaveTextContent(
    "Ancora nessuna ricetta. Pubblica tu la prima.",
  );
});

test("«Write your recipe» opens the guide; the recipe then stands in «My recipes»", async () => {
  await render(<UserRecipesSection door={door(answers(NONE))} />);
  await fireEvent.press(screen.getByTestId("user-recipes-write"));
  expect(screen.getByTestId("wizard-count")).toHaveTextContent(
    "Your recipe · Step 1 of 4",
  );
  await fireEvent.changeText(screen.getByTestId("wizard-name"), "Soup");
  await fireEvent.press(screen.getByTestId("wizard-close"));
  expect(screen.getByTestId("my-recipe-mine-1")).toHaveTextContent(/^SoupDraft/);
  // One button to write, the invitation's.
  expect(screen.queryByTestId("my-recipes-write")).toBeNull();
  // A draft says nothing of MuW.
  expect(screen.queryByTestId("my-recipe-mine-1-muw")).toBeNull();
});

test("the last recipes published are cards, and «See all» opens the whole list", async () => {
  const fetchFn = answers(LAST, LAST);
  await render(<UserRecipesSection door={door(fetchFn)} />);
  await screen.findByTestId(`community-recipe-${RISOTTO.id}`);
  expect(asked(fetchFn)).toEqual([`GET /recipes?language=en&limit=${SECTION_CARDS}`]);
  expect(screen.getByTestId(`community-recipe-${PORRIDGE.id}`)).toHaveTextContent(
    /Recipe by bob/,
  );
  expect(screen.queryByTestId("community-recipes")).toBeNull();
  await fireEvent.press(screen.getByTestId("user-recipes-all"));
  expect(screen.getByTestId("community-recipes")).toBeOnTheScreen();
  expect(await screen.findByTestId("community-group-desserts")).toBeOnTheScreen();
  expect(asked(fetchFn)[1]).toBe("GET /recipes?language=en&limit=20");
  await fireEvent.press(screen.getByTestId("community-close"));
  expect(screen.queryByTestId("community-recipes")).toBeNull();
});

test("a card opens the page of the recipe", async () => {
  await render(<UserRecipesSection door={door(answers(LAST))} />);
  await fireEvent.press(await screen.findByTestId(`community-recipe-${RISOTTO.id}`));
  expect(screen.getByTestId("user-recipe-name")).toHaveTextContent("Lemon risotto");
  expect(screen.getByTestId("user-recipe-unchecked")).toBeOnTheScreen();
});

test("with nobody in, the section invites to write and says to log in for the rest", async () => {
  const fetchFn = answers();
  await render(<UserRecipesSection door={door(fetchFn, { session: null })} />);
  expect(screen.getByTestId("user-recipes-write")).toBeOnTheScreen();
  expect(screen.getByTestId("user-recipes-log-in")).toHaveTextContent(
    "Log in to see the community's recipes.",
  );
  expect(fetchFn).not.toHaveBeenCalled();
});

test("the list did not come: the section says so and the rest stays", async () => {
  const fetchFn = answers({ status: 500, body: apiError("http_error") }, LAST);
  await render(<UserRecipesSection door={door(fetchFn)} />);
  expect(await screen.findByTestId("community-failed")).toHaveTextContent(
    "The recipes could not be loaded.Try again",
  );
  expect(screen.getByTestId("user-recipes-write")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("community-again"));
  await screen.findByTestId(`community-recipe-${RISOTTO.id}`);
});

test("one's own recipe says what it is on MuW, under its row", async () => {
  const recipe = written();
  await render(<UserRecipesSection door={door(answers(NONE))} />);
  expect(screen.getByRole("header", { name: "My recipes" })).toBeOnTheScreen();
  expect(screen.getByTestId(`my-recipe-${recipe.id}-publish`)).toHaveTextContent(
    "Publish",
  );
  expect(screen.queryByTestId(`my-recipe-${recipe.id}-on-muw`)).toBeNull();
});

test("deleting a recipe that is on MuW says so, and takes it off MuW first", async () => {
  const recipe = await onMuw();
  const fetchFn = answers(NONE, new Error("offline"), { status: 204 }, NONE);
  await render(<UserRecipesSection door={door(fetchFn)} />);
  expect(screen.getByTestId(`my-recipe-${recipe.id}-on-muw`)).toHaveTextContent(
    "On MuW",
  );
  await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-delete`));
  expect(screen.getByTestId(`my-recipe-${recipe.id}-ask`)).toHaveTextContent(
    "Delete this recipe? It is removed from this phone, with its photos, and from MuW.CancelDelete",
  );
  // No network: it stays on MuW, so it stays on the phone, and says why.
  await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-delete-yes`));
  expect(
    await screen.findByTestId(`my-recipe-${recipe.id}-delete-problem`),
  ).toHaveTextContent("No connection. Try again when you are online.");
  expect(myRecipe(recipe.id)).not.toBeNull();
  expect(publishedOf(recipe.id, OWNER)).not.toBeNull();

  await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-delete-yes`));
  await act(async () => {});
  expect(asked(fetchFn).slice(1, 3)).toEqual([
    `DELETE /me/recipe-posts/${KEY}`,
    `DELETE /me/recipe-posts/${KEY}`,
  ]);
  expect(myRecipe(recipe.id)).toBeNull();
  expect(publishedOf(recipe.id, OWNER)).toBeNull();
  expect(screen.queryByTestId(`my-recipe-${recipe.id}`)).toBeNull();
});

test("a recipe that leaves MuW has the cards asked again: it is no longer among them", async () => {
  const recipe = await onMuw();
  const fetchFn = answers(LAST, { status: 204 }, NONE);
  await render(<UserRecipesSection door={door(fetchFn)} />);
  await screen.findByTestId(`community-recipe-${RISOTTO.id}`);
  await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-remove`));
  await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-remove-yes`));
  expect(await screen.findByTestId("user-recipes-none")).toBeOnTheScreen();
  expect(screen.queryByTestId(`community-recipe-${RISOTTO.id}`)).toBeNull();
  expect(asked(fetchFn).filter((one) => one.startsWith("GET /recipes"))).toHaveLength(
    2,
  );
});

test("deleting a recipe that never went asks the question of before and calls nothing", async () => {
  const recipe = written();
  const fetchFn = answers(NONE);
  await render(<UserRecipesSection door={door(fetchFn)} />);
  await screen.findByTestId("user-recipes-none");
  await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-delete`));
  expect(screen.getByTestId(`my-recipe-${recipe.id}-ask`)).toHaveTextContent(
    "Delete this recipe? It is removed from this phone, with its photos.CancelDelete",
  );
  await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-delete-yes`));
  await act(async () => {});
  expect(myRecipe(recipe.id)).toBeNull();
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("the saved copies are listed, the last saved first, and open as copies", async () => {
  saveRecipe(RISOTTO);
  saveRecipe(PORRIDGE);
  const fetchFn = answers(NONE, { status: 404, body: apiError("http_error") });
  await render(<UserRecipesSection door={door(fetchFn)} />);
  expect(screen.getByRole("header", { name: "Saved recipes" })).toBeOnTheScreen();
  const rows = screen.getAllByTestId(/^saved-recipe-/);
  expect(rows.map((row) => row.props.testID as string)).toEqual([
    `saved-recipe-${PORRIDGE.id}`,
    `saved-recipe-${RISOTTO.id}`,
  ]);
  expect(rows[1]).toHaveTextContent("Lemon risottoRecipe by ada");
  await screen.findByTestId("user-recipes-none");
  await fireEvent.press(rows[1]);
  expect(screen.getByTestId("user-recipe-name")).toHaveTextContent("Lemon risotto");
  expect(await screen.findByTestId("user-recipe-gone")).toBeOnTheScreen();
  expect(screen.getByTestId("user-recipe-save")).toHaveTextContent("Remove from saved");
  // Removed from the saved: it leaves the section.
  await fireEvent.press(screen.getByTestId("user-recipe-save"));
  expect(screen.queryByTestId(`saved-recipe-${RISOTTO.id}`)).toBeNull();
  expect(screen.getByTestId(`saved-recipe-${PORRIDGE.id}`)).toBeOnTheScreen();
});

test("on, the section stands in «Recipes» under MuW's own, above the foot", async () => {
  await render(<RecipesView today="2026-11-23" />);
  const section = screen.getByTestId("user-recipes-section");
  expect(section).toBeOnTheScreen();
  const all = JSON.stringify(screen.toJSON());
  const at = (mark: string) => all.indexOf(`"testID":"${mark}"`);
  expect(at("user-recipes-section")).toBeGreaterThan(0);
  expect(at("recipes-write")).toBeGreaterThan(at("user-recipes-section"));
});
