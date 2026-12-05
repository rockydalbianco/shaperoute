import list from "@shaperoute/shared-types/fixtures/community-recipes.json";
import detail from "@shaperoute/shared-types/fixtures/drawing-details-photos.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  CommunityRecipe,
  CommunityRecipes,
  Session,
} from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { answers, apiError } from "../../account/testing";
import { saveLanguageChoice } from "../../i18n/language";
import { localDayOf } from "../localDay";
import { loadPlan } from "../nutritionStore";
import type { MemoryDisk } from "../photo/memoryDisk";
import { forgetNutrition, mealsOn } from "../useNutrition";
import { postedNumbers } from "./postedRecipe";
import type { RecipeDoor } from "./publishRecipe";
import {
  copyOf,
  forgetSavedRecipes,
  isSaved,
  postedOfCopy,
  SAVED_FILE,
  saveRecipe,
} from "./savedRecipes";
import { UserRecipeSheet } from "./UserRecipeSheet";

// The page of a member's recipe (TASK-564 part C1, ADR-0442): who wrote
// it, that MuW did not check it, its photos, its numbers counted on this
// phone, «Save», and the reactions, the comments and the report of any
// post.

jest.mock("./userRecipesOn", () => ({ USER_RECIPES_ON: true }));
jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);
// The reactions, the comments and the report are the ones of every post,
// with their own tests: here only that the page shows them, of this post.
jest.mock("../../social/DrawingReactions", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    DrawingReactions: (props: {
      drawingId: string;
      beside?: import("react").ReactNode;
    }) => createElement(View, { testID: `reactions-${props.drawingId}` }, props.beside),
  };
});
jest.mock("../../social/DrawingComments", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    DrawingComments: (props: { drawingId: string }) =>
      createElement(View, { testID: `comments-${props.drawingId}` }),
  };
});
jest.mock("../../social/ReportMenu", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  const { Pressable, Text } =
    jest.requireActual<typeof import("react-native")>("react-native");
  return {
    ReportMenu: (props: {
      target: { kind: string; id: string };
      person: { username: string };
      onBlocked: () => void;
    }) =>
      createElement(
        Pressable,
        { testID: "report-menu", onPress: props.onBlocked },
        createElement(
          Text,
          null,
          `${props.target.kind} ${props.target.id} ${props.person.username}`,
        ),
      ),
  };
});

const disk = jest.requireMock<MemoryDisk>("expo-file-system");
const URL = "http://api";
const SESSION = session as Session;
const [RISOTTO, PORRIDGE] = (list as CommunityRecipes).recipes;
const TODAY = localDayOf(new Date());

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
    forgetSavedRecipes();
    forgetNutrition();
  });
  disk.files.clear();
  disk.state.failing = false;
});

function door(more: Partial<RecipeDoor> = {}): RecipeDoor {
  return {
    baseUrl: URL,
    session: SESSION,
    fetchFn: answers() as unknown as typeof fetch,
    key: null,
    ...more,
  };
}

async function open(
  recipe: CommunityRecipe,
  more: Partial<Parameters<typeof UserRecipeSheet>[0]> = {},
) {
  const onClose = jest.fn();
  await render(
    <UserRecipeSheet
      visible
      recipe={recipe}
      onClose={onClose}
      door={door()}
      {...more}
    />,
  );
  return onClose;
}

test("the page says whose the recipe is and that MuW did not check it", async () => {
  await open(RISOTTO);
  expect(screen.getByRole("header", { name: "Lemon risotto" })).toBeOnTheScreen();
  expect(screen.getByTestId("user-recipe-author")).toHaveTextContent("Recipe by ada");
  expect(screen.getByTestId("user-recipe-unchecked")).toHaveTextContent(
    "Written by a user, not checked by MuW.",
  );
  expect(screen.getByTestId("user-recipe-times")).toHaveTextContent(
    "Preparation: 10 minCooking: 20 min",
  );
  expect(
    screen.getByText("Check the ingredients if you have an allergy or an intolerance."),
  ).toBeOnTheScreen();
  expect(screen.queryByTestId("user-recipe-gone")).toBeNull();
});

test("the photos are the post's, read with the account's token", async () => {
  await open(PORRIDGE);
  const first = screen.getByTestId("user-recipe-photo-1");
  expect(first.props.source).toMatchObject({
    uri: `${URL}${PORRIDGE.photos[0].url}`,
    headers: { Authorization: `Bearer ${SESSION.token}` },
  });
  expect(screen.getByTestId("user-recipe-photo-2")).toBeOnTheScreen();
  // No time said: no pill.
  expect(screen.queryByTestId("user-recipe-times")).toBeNull();
});

test("the numbers are counted on this phone, and say what they leave out", async () => {
  await open(RISOTTO);
  const kcal = postedNumbers(RISOTTO.recipe)!.kcal;
  expect(screen.getByTestId("user-recipe-sheet")).toHaveTextContent(
    new RegExp(String(kcal)),
  );
  expect(screen.getByTestId("user-recipe-uncounted")).toHaveTextContent(
    "Calories count only the ingredients from the list.",
  );
});

test("the ingredients: the list's with their grams, the written ones as written", async () => {
  await open(RISOTTO);
  expect(screen.getByTestId("user-recipe-ingredient-0")).toHaveTextContent(/160 g$/);
  expect(screen.getByTestId("user-recipe-ingredient-3")).toHaveTextContent(
    "The zest and juice of one lemon",
  );
  expect(screen.getByTestId("user-recipe-step-0")).toHaveTextContent(
    "1Toast the rice in half of the butter for a minute, stirring.",
  );
  // For four: the grams double, the written lines stay.
  expect(screen.getByTestId("user-recipe-servings")).toHaveTextContent("2");
  await fireEvent.press(screen.getByLabelText("More Servings"));
  await fireEvent.press(screen.getByLabelText("More Servings"));
  expect(screen.getByTestId("user-recipe-ingredient-0")).toHaveTextContent(/320 g$/);
  expect(screen.getByTestId("user-recipe-ingredient-3")).toHaveTextContent(
    "The zest and juice of one lemon",
  );
});

test("the foods of the list are named in the app's language; the author's words stay", async () => {
  await act(async () => saveLanguageChoice("it"));
  await open(RISOTTO);
  expect(screen.getByTestId("user-recipe-author")).toHaveTextContent("Ricetta di ada");
  expect(screen.getByTestId("user-recipe-unchecked")).toHaveTextContent(
    "Scritta da un utente, non controllata da MuW.",
  );
  expect(screen.getByRole("header", { name: "Lemon risotto" })).toBeOnTheScreen();
  expect(screen.getByTestId("user-recipe-ingredient-3")).toHaveTextContent(
    "The zest and juice of one lemon",
  );
});

test("«Cook step by step» opens the steps, one at a time", async () => {
  await open(RISOTTO);
  await fireEvent.press(screen.getByTestId("user-recipe-cook"));
  expect(screen.getAllByText(/Toast the rice/).length).toBeGreaterThan(1);
});

test("«Add to diary» writes one serving of the list's ingredients", async () => {
  await open(RISOTTO);
  await fireEvent.press(screen.getByRole("button", { name: "Add to diary" }));
  expect(screen.queryByText("Which day?")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Lunch" }));
  expect(screen.getByTestId("user-recipe-added")).toHaveTextContent("Added");
  expect(
    mealsOn(TODAY).lunch.map((portion) => [portion.food.key, portion.grams]),
  ).toEqual([
    ["usda-168877", 80],
    ["usda-173430", 10],
    ["usda-170848", 15],
  ]);
});

test("«Add to my plan» asks the day and the meal", async () => {
  await open(RISOTTO);
  await fireEvent.press(screen.getByRole("button", { name: "Add to my plan" }));
  expect(screen.getByRole("header", { name: "Which day?" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("user-recipe-day-wed"));
  await fireEvent.press(screen.getByRole("button", { name: "Dinner" }));
  expect(screen.getByTestId("user-recipe-added")).toBeOnTheScreen();
  expect(loadPlan().wed.dinner).toHaveLength(3);
  expect(mealsOn(TODAY).dinner).toEqual([]);
});

test("a recipe of written lines only offers no diary and no plan", async () => {
  const written: CommunityRecipe = {
    ...RISOTTO,
    recipe: { ...RISOTTO.recipe, ingredients: [{ text: "Two eggs" }] },
  };
  await open(written);
  expect(screen.queryByTestId("user-recipe-to-diary")).toBeNull();
  expect(screen.queryByTestId("user-recipe-to-plan")).toBeNull();
  expect(
    screen.queryByText(
      "The ingredients for one serving are added to the meal: you can change the grams.",
    ),
  ).toBeNull();
  expect(screen.getByTestId("user-recipe-uncounted")).toBeOnTheScreen();
});

test("«Save» keeps a copy on the phone, with the author's name", async () => {
  await open(RISOTTO);
  expect(
    screen.getByText(
      "A saved copy stays on your phone, with the author's name, even if the recipe is removed from MuW.",
    ),
  ).toBeOnTheScreen();
  const save = screen.getByTestId("user-recipe-save");
  expect(save).toHaveTextContent("Save");
  await fireEvent.press(save);
  expect(screen.getByTestId("user-recipe-save")).toHaveTextContent("Saved");
  expect(screen.getByTestId("user-recipe-save")).toBeSelected();
  expect(isSaved(RISOTTO.id)).toBe(true);
  const kept = JSON.parse(
    disk.files.get(`file:///documents/${SAVED_FILE}`)!,
  ) as unknown[];
  expect(kept).toEqual([copyOf(RISOTTO)]);
  // Pressed again, the copy leaves the phone.
  await fireEvent.press(screen.getByTestId("user-recipe-save"));
  expect(isSaved(RISOTTO.id)).toBe(false);
  expect(screen.getByTestId("user-recipe-save")).toHaveTextContent("Save");
});

test("a full phone: «Save» says the recipe was not kept", async () => {
  await open(RISOTTO);
  disk.state.failing = true;
  await fireEvent.press(screen.getByTestId("user-recipe-save"));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "This recipe could not be kept on the phone. Try again.",
  );
});

test("another's recipe has the reactions, the comments and the report of a post", async () => {
  const onBlocked = jest.fn();
  const onClose = await open(RISOTTO, { onBlocked });
  expect(screen.getByTestId(`reactions-${RISOTTO.id}`)).toBeOnTheScreen();
  expect(screen.getByTestId(`comments-${RISOTTO.id}`)).toBeOnTheScreen();
  expect(screen.getByTestId("report-menu")).toHaveTextContent(
    `drawing ${RISOTTO.id} ada`,
  );
  // Blocked: the page closes and the list is asked again.
  await fireEvent.press(screen.getByTestId("report-menu"));
  expect(onBlocked).toHaveBeenCalledTimes(1);
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("one's own recipe has no report and no «Save»", async () => {
  const own: CommunityRecipe = {
    ...RISOTTO,
    author: { public_id: SESSION.user.public_id!, username: SESSION.user.username },
  };
  await open(own);
  expect(screen.queryByTestId("report-menu")).toBeNull();
  expect(screen.queryByTestId("user-recipe-save")).toBeNull();
  expect(screen.getByTestId(`reactions-${own.id}`)).toBeOnTheScreen();
});

describe("a saved copy", () => {
  test("still on MuW: the post's photos, reactions and report come back", async () => {
    saveRecipe(PORRIDGE);
    const fetchFn = answers({
      status: 200,
      body: { ...detail, id: PORRIDGE.id, photos: PORRIDGE.photos },
    });
    await open(postedOfCopy(copyOf(PORRIDGE)), {
      copy: true,
      door: door({ fetchFn: fetchFn as unknown as typeof fetch }),
    });
    expect(screen.getByTestId("user-recipe-author")).toHaveTextContent("Recipe by bob");
    expect(screen.getByTestId("user-recipe-save")).toHaveTextContent(
      "Remove from saved",
    );
    expect(fetchFn.mock.calls[0][0]).toBe(`${URL}/drawings/${PORRIDGE.id}`);
    // Until the post answers, the copy shows what the phone has.
    expect(await screen.findByTestId("user-recipe-post")).toBeOnTheScreen();
    expect(screen.getByTestId("user-recipe-photo-2")).toBeOnTheScreen();
    expect(screen.getByTestId("report-menu")).toBeOnTheScreen();
    expect(screen.queryByTestId("user-recipe-gone")).toBeNull();
  });

  test("removed from MuW: the copy stays, with the author's name, and says so", async () => {
    saveRecipe(RISOTTO);
    const fetchFn = answers({ status: 404, body: apiError("http_error") });
    await open(postedOfCopy(copyOf(RISOTTO)), {
      copy: true,
      door: door({ fetchFn: fetchFn as unknown as typeof fetch }),
    });
    expect(await screen.findByTestId("user-recipe-gone")).toHaveTextContent(
      "This recipe is no longer on MuW. This is the copy saved on your phone.",
    );
    expect(screen.getByRole("header", { name: "Lemon risotto" })).toBeOnTheScreen();
    expect(screen.getByTestId("user-recipe-author")).toHaveTextContent("Recipe by ada");
    expect(screen.getByTestId("user-recipe-ingredient-0")).toHaveTextContent(/160 g$/);
    // No post any more: no photos, no reactions, no report.
    expect(screen.queryByTestId("user-recipe-photos")).toBeNull();
    expect(screen.queryByTestId("user-recipe-post")).toBeNull();
    expect(screen.queryByTestId("report-menu")).toBeNull();
    // It can still be cooked, added to the diary, and removed from the saved.
    expect(screen.getByTestId("user-recipe-to-diary")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("user-recipe-save"));
    expect(isSaved(RISOTTO.id)).toBe(false);
  });

  test("with nobody in, the copy is read all the same and nothing is asked", async () => {
    saveRecipe(RISOTTO);
    const fetchFn = answers();
    await open(postedOfCopy(copyOf(RISOTTO)), {
      copy: true,
      door: door({ session: null, fetchFn: fetchFn as unknown as typeof fetch }),
    });
    expect(screen.getByRole("header", { name: "Lemon risotto" })).toBeOnTheScreen();
    expect(fetchFn).not.toHaveBeenCalled();
    expect(screen.queryByTestId("user-recipe-post")).toBeNull();
  });
});

test("with no recipe the sheet is empty", async () => {
  await render(<UserRecipeSheet visible recipe={null} onClose={jest.fn()} />);
  expect(screen.queryByTestId("user-recipe-name")).toBeNull();
});
