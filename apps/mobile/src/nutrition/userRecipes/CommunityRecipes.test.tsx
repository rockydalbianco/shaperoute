import list from "@shaperoute/shared-types/fixtures/community-recipes.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { CommunityRecipes as Listed, Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { SESSION_ENDED } from "../../account/messages";
import { answers, apiError } from "../../account/testing";
import { saveLanguageChoice } from "../../i18n/language";
import type { MemoryDisk } from "../photo/memoryDisk";
import { forgetNutrition } from "../useNutrition";
import { COMMUNITY_PAGE, CommunityRecipes } from "./CommunityRecipes";
import { postedNumbers } from "./postedRecipe";
import type { RecipeDoor } from "./publishRecipe";
import { forgetSavedRecipes } from "./savedRecipes";

// «See all» (TASK-564 part C1, the user's choice 7): the whole list of the
// members' recipes, with the five groups, a page at a time.

jest.mock("./userRecipesOn", () => ({ USER_RECIPES_ON: true }));
jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);
// The reactions, the comments and the report have their own tests.
jest.mock("../../social/DrawingReactions", () => ({ DrawingReactions: () => null }));
jest.mock("../../social/DrawingComments", () => ({ DrawingComments: () => null }));
jest.mock("../../social/ReportMenu", () => ({ ReportMenu: () => null }));

const disk = jest.requireMock<MemoryDisk>("expo-file-system");
const URL = "http://api";
const SESSION = session as Session;
const LIST = list as Listed;
const [RISOTTO, PORRIDGE] = LIST.recipes;
const LAST: Listed = { recipes: LIST.recipes, next: null };
const NONE: Listed = { recipes: [], next: null };

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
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
    ...more,
  };
}

function asked(fetchFn: jest.Mock): string[] {
  return fetchFn.mock.calls.map(([url]: [string]) => url.replace(URL, ""));
}

async function open(fetchFn: jest.Mock, more: Partial<RecipeDoor> = {}) {
  const onClose = jest.fn();
  await render(
    <CommunityRecipes visible onClose={onClose} door={door(fetchFn, more)} />,
  );
  return onClose;
}

test("the list is asked in the app's language, and shows whose each recipe is", async () => {
  const fetchFn = answers({ status: 200, body: LAST });
  await open(fetchFn);
  expect(screen.getByRole("header", { name: "Community recipes" })).toBeOnTheScreen();
  const card = await screen.findByTestId(`community-recipe-${RISOTTO.id}`);
  expect(asked(fetchFn)).toEqual([`/recipes?language=en&limit=${COMMUNITY_PAGE}`]);
  const kcal = postedNumbers(RISOTTO.recipe)!.kcal;
  expect(card).toHaveTextContent(
    `Lemon risottoRecipe by ada${kcal} kcal per serving (est.)`,
  );
  expect(card).toHaveProp(
    "accessibilityLabel",
    `Lemon risotto, Recipe by ada, ${kcal} kcal per serving (est.)`,
  );
  expect(screen.getByTestId(`community-recipe-${PORRIDGE.id}`)).toHaveTextContent(
    /^Porridge della domenicaRecipe by bob/,
  );
  // The last page: nothing more to ask.
  expect(screen.queryByTestId("community-more")).toBeNull();
  expect(screen.queryByTestId("community-none")).toBeNull();
});

test("in Italian the list is asked in Italian", async () => {
  await act(async () => saveLanguageChoice("it"));
  const fetchFn = answers({ status: 200, body: LAST });
  await open(fetchFn);
  await screen.findByTestId(`community-recipe-${RISOTTO.id}`);
  expect(asked(fetchFn)).toEqual([`/recipes?language=it&limit=${COMMUNITY_PAGE}`]);
  expect(
    screen.getByRole("header", { name: "Ricette degli utenti" }),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("community-group-all")).toHaveTextContent("Tutte");
});

test("the five groups: one chosen asks for its recipes only", async () => {
  const fetchFn = answers(
    { status: 200, body: LAST },
    { status: 200, body: { recipes: [PORRIDGE], next: null } },
    { status: 200, body: NONE },
    { status: 200, body: LAST },
  );
  await open(fetchFn);
  await screen.findByTestId(`community-recipe-${RISOTTO.id}`);
  expect(
    screen.getAllByRole("radio").map((chip) => chip.props.testID as string),
  ).toEqual([
    "community-group-all",
    "community-group-breakfast",
    "community-group-first",
    "community-group-second",
    "community-group-desserts",
    "community-group-snacks",
  ]);
  expect(screen.getByTestId("community-group-all")).toBeSelected();
  expect(screen.getByTestId("community-group-all")).toHaveTextContent("All");

  await fireEvent.press(screen.getByTestId("community-group-breakfast"));
  expect(screen.getByTestId("community-group-breakfast")).toBeSelected();
  // The recipes of before are not shown as this group's.
  expect(screen.queryByTestId(`community-recipe-${RISOTTO.id}`)).toBeNull();
  await screen.findByTestId(`community-recipe-${PORRIDGE.id}`);
  expect(asked(fetchFn)[1]).toBe(
    `/recipes?language=en&group=breakfast&limit=${COMMUNITY_PAGE}`,
  );

  await fireEvent.press(screen.getByTestId("community-group-desserts"));
  expect(await screen.findByTestId("community-none")).toHaveTextContent(
    "No recipes in this category yet.",
  );

  await fireEvent.press(screen.getByTestId("community-group-all"));
  await screen.findByTestId(`community-recipe-${RISOTTO.id}`);
  expect(asked(fetchFn)[3]).toBe(`/recipes?language=en&limit=${COMMUNITY_PAGE}`);
});

test("with no recipe at all the list invites to publish the first", async () => {
  await open(answers({ status: 200, body: NONE }));
  expect(await screen.findByTestId("community-none")).toHaveTextContent(
    "No recipes yet. Be the first to publish one.",
  );
});

test("«Show more» asks the next page and adds it, no recipe twice", async () => {
  const third = { ...PORRIDGE, id: "third-recipe" };
  const fetchFn = answers(
    { status: 200, body: { recipes: [RISOTTO], next: "0-17/9" } },
    // A recipe published meanwhile moved the pages by one.
    { status: 200, body: { recipes: [RISOTTO, PORRIDGE], next: "0-18" } },
    new Error("offline"),
    { status: 200, body: { recipes: [third], next: null } },
  );
  await open(fetchFn);
  await screen.findByTestId(`community-recipe-${RISOTTO.id}`);
  await fireEvent.press(screen.getByTestId("community-more"));
  await screen.findByTestId(`community-recipe-${PORRIDGE.id}`);
  expect(asked(fetchFn)[1]).toBe(
    `/recipes?language=en&limit=${COMMUNITY_PAGE}&cursor=0-17%2F9`,
  );
  expect(screen.getAllByTestId(/^community-recipe-/)).toHaveLength(2);

  // No network: the recipes read stay, and it says why.
  await fireEvent.press(screen.getByTestId("community-more"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "No connection. Try again when you are online.",
  );
  expect(screen.getAllByTestId(/^community-recipe-/)).toHaveLength(2);

  await fireEvent.press(screen.getByTestId("community-more"));
  await screen.findByTestId("community-recipe-third-recipe");
  expect(asked(fetchFn)[3]).toMatch(/cursor=0-18$/);
  expect(screen.queryByTestId("community-more")).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("the list did not come: it says so, and «Try again» asks again", async () => {
  const fetchFn = answers(
    new Error("offline"),
    { status: 500, body: apiError("http_error") },
    { status: 401, body: apiError("session_expired") },
    { status: 200, body: LAST },
  );
  await open(fetchFn);
  expect(await screen.findByTestId("community-failed")).toHaveTextContent(
    "The recipes could not be loaded.No connection. Try again when you are online.Try again",
  );
  await fireEvent.press(screen.getByTestId("community-again"));
  // Nothing of «publishing» is said of a list that did not load.
  await waitFor(() =>
    expect(screen.getByTestId("community-failed")).toHaveTextContent(
      /^The recipes could not be loaded\.Try again$/,
    ),
  );
  await fireEvent.press(screen.getByTestId("community-again"));
  await screen.findByText(SESSION_ENDED);
  await fireEvent.press(screen.getByTestId("community-again"));
  await screen.findByTestId(`community-recipe-${RISOTTO.id}`);
  expect(screen.queryByTestId("community-failed")).toBeNull();
});

test("with nobody in, the list says to log in and asks nothing", async () => {
  const fetchFn = answers();
  await open(fetchFn, { session: null });
  expect(screen.getByTestId("community-log-in")).toHaveTextContent(
    "Log in to see the community's recipes.",
  );
  expect(fetchFn).not.toHaveBeenCalled();
});

test("the cover is the post's first photo, small, read with the account's token", async () => {
  await open(answers({ status: 200, body: LAST }));
  const cover = await screen.findByTestId(`community-cover-${RISOTTO.id}`);
  expect(cover.props.source.uri).toContain(`/drawings/${RISOTTO.id}/photos/1`);
  expect(cover.props.source.headers).toEqual({
    Authorization: `Bearer ${SESSION.token}`,
  });
});

test("a touch opens the page of the recipe; the cross closes the list", async () => {
  const onClose = await open(answers({ status: 200, body: LAST }));
  await fireEvent.press(await screen.findByTestId(`community-recipe-${PORRIDGE.id}`));
  expect(screen.getByTestId("user-recipe-name")).toHaveTextContent(
    "Porridge della domenica",
  );
  expect(screen.getByTestId("user-recipe-author")).toHaveTextContent("Recipe by bob");
  await fireEvent.press(screen.getByTestId("user-recipe-close"));
  await fireEvent.press(screen.getByTestId("community-close"));
  expect(onClose).toHaveBeenCalledTimes(1);
});
