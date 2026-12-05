/**
 * «Recipe» of the Feed's «+» (TASK-564 part C2, ADR-0442, the user's «Sì,
 * approvo» of 2026-12-05): «Choose a recipe» among the ones written on the
 * phone and not on MuW yet, «Write your recipe» on top; a whole recipe goes
 * on to the publishing, a draft opens the guide again; with none, the guide
 * at once, and the recipe saved whole from it goes on to the publishing.
 */
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import type { MyRecipe } from "../nutrition/userRecipes/myRecipes";
import type { MemoryDisk } from "../nutrition/photo/memoryDisk";
import {
  forgetPublishedRecipes,
  keepPublished,
} from "../nutrition/userRecipes/publishedRecipes";
import type { RecipeDoor } from "../nutrition/userRecipes/publishRecipe";
import {
  forgetMyRecipes,
  startMyRecipe,
  writeMyRecipe,
} from "../nutrition/userRecipes/useMyRecipes";
import { RecipePostFlow } from "./RecipePostFlow";

jest.mock("../nutrition/userRecipes/userRecipesOn", () => ({ USER_RECIPES_ON: true }));
jest.mock("expo-file-system", () =>
  jest.requireActual("../nutrition/photo/memoryDisk").memoryDisk(),
);

// The guide and the publishing are parts B's and C1's, with their own
// tests: here what the flow asks of them, and what it does when they end.
type GuideProps = {
  visible: boolean;
  recipeId: string | null;
  onClose: () => void;
  onGone?: () => void;
};
type PublishProps = {
  visible: boolean;
  recipeId: string;
  onDone: (published: boolean) => void;
};
const mockGuide: { current: GuideProps | null } = { current: null };
const mockPublish: { current: PublishProps | null } = { current: null };
jest.mock("../nutrition/userRecipes/RecipeWizard", () => ({
  ...jest.requireActual("../nutrition/userRecipes/RecipeWizard"),
  RecipeWizard: (props: GuideProps) => {
    mockGuide.current = props;
    return null;
  },
}));
jest.mock("../nutrition/userRecipes/MyRecipePublish", () => ({
  PublishRecipeFlow: (props: PublishProps) => {
    mockPublish.current = props;
    return null;
  },
}));

const disk = jest.requireMock<MemoryDisk>("expo-file-system");
const SESSION = session as Session;
const DOOR: RecipeDoor = { baseUrl: "http://api", session: SESSION };

/** A recipe written on the phone: whole, unless `more` leaves it short. */
function written(more: Partial<MyRecipe> = {}): MyRecipe {
  const recipe: MyRecipe = {
    ...startMyRecipe("en"),
    name: "Grandma's pasta",
    group: "first",
    ingredients: [{ text: "A handful of pasta" }],
    steps: ["Boil the pasta."],
    ...more,
  };
  writeMyRecipe(recipe);
  return recipe;
}

function guide(): GuideProps {
  if (mockGuide.current === null) {
    throw new Error("the guide was never drawn");
  }
  return mockGuide.current;
}

function publishing(): PublishProps | null {
  return mockPublish.current;
}

async function show() {
  const onDone = jest.fn();
  await render(<RecipePostFlow onDone={onDone} door={DOOR} />);
  return onDone;
}

beforeEach(() => {
  mockGuide.current = null;
  mockPublish.current = null;
});

afterEach(async () => {
  await act(async () => {
    forgetMyRecipes();
    forgetPublishedRecipes();
  });
  disk.files.clear();
});

describe("with no recipe to choose from", () => {
  test("the guide opens at once, on a new recipe", async () => {
    await show();
    expect(guide().visible).toBe(true);
    expect(guide().recipeId).toBeNull();
    expect(publishing()).toBeNull();
  });

  test("a recipe saved whole goes on to the publishing, once the guide is gone", async () => {
    const onDone = await show();
    let recipe: MyRecipe | null = null;
    await act(async () => {
      recipe = written();
    });
    await act(async () => guide().onClose());
    expect(guide().visible).toBe(false);
    // Not while the guide is still on its way down (iOS).
    expect(publishing()).toBeNull();
    await act(async () => guide().onGone?.());
    expect(publishing()).toMatchObject({ visible: true, recipeId: recipe!.id });
    expect(onDone).not.toHaveBeenCalled();
  });

  test("closed with nothing written, the «+» closes", async () => {
    const onDone = await show();
    await act(async () => guide().onClose());
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => guide().onGone?.());
    expect(onDone).toHaveBeenCalledWith(false);
    expect(publishing()).toBeNull();
  });

  test("closed on a draft, the list shows it and nothing is published", async () => {
    const onDone = await show();
    let draft: MyRecipe | null = null;
    await act(async () => {
      draft = written({ steps: [] });
    });
    await act(async () => guide().onClose());
    await act(async () => guide().onGone?.());
    expect(publishing()).toBeNull();
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.getByTestId(`recipe-post-${draft!.id}`)).toHaveTextContent(
      /Grandma's pasta.*Draft/,
    );
  });
});

describe("with recipes on the phone", () => {
  test("«Choose a recipe», «Write your recipe» on top, the last started first", async () => {
    const first = written({ name: "Soup" });
    const second = written({ name: "Cake", group: "desserts" });
    await show();
    expect(guide().visible).toBe(false);
    expect(screen.getByRole("header", { name: "Choose a recipe" })).toBeOnTheScreen();
    const rows = screen.getAllByTestId(/^recipe-post-(write|mine-\d+)$/);
    expect(rows.map((row) => row.props.testID)).toEqual([
      "recipe-post-write",
      `recipe-post-${second.id}`,
      `recipe-post-${first.id}`,
    ]);
    expect(screen.getByTestId("recipe-post-write")).toHaveTextContent(
      "Write your recipe",
    );
    expect(screen.getByTestId(`recipe-post-${second.id}`)).toHaveProp(
      "accessibilityLabel",
      "Cake, Desserts",
    );
  });

  test("a whole recipe goes on to the publishing at a tap", async () => {
    const recipe = written();
    await show();
    await fireEvent.press(screen.getByTestId(`recipe-post-${recipe.id}`));
    expect(publishing()).toMatchObject({ visible: true, recipeId: recipe.id });
    expect(guide().visible).toBe(false);
  });

  test("a draft opens the guide again on it; left a draft, nothing follows", async () => {
    const draft = written({ name: "" });
    const onDone = await show();
    expect(screen.getByTestId(`recipe-post-${draft.id}`)).toHaveTextContent(
      /Untitled recipe.*Draft/,
    );
    await fireEvent.press(screen.getByTestId(`recipe-post-${draft.id}`));
    expect(guide()).toMatchObject({ visible: true, recipeId: draft.id });
    await act(async () => guide().onClose());
    await act(async () => guide().onGone?.());
    expect(publishing()).toBeNull();
    expect(onDone).not.toHaveBeenCalled();
  });

  test("a draft finished in the guide goes on to the publishing", async () => {
    const draft = written({ name: "" });
    await show();
    await fireEvent.press(screen.getByTestId(`recipe-post-${draft.id}`));
    await act(async () => {
      writeMyRecipe({ ...draft, name: "Soup" });
    });
    await act(async () => guide().onClose());
    await act(async () => guide().onGone?.());
    expect(publishing()).toMatchObject({ visible: true, recipeId: draft.id });
  });

  test("«Write your recipe» opens the guide on a new one, then its publishing", async () => {
    const old = written({ name: "Soup" });
    await show();
    await fireEvent.press(screen.getByTestId("recipe-post-write"));
    expect(guide()).toMatchObject({ visible: true, recipeId: null });
    let fresh: MyRecipe | null = null;
    await act(async () => {
      fresh = written({ name: "Cake" });
    });
    await act(async () => guide().onClose());
    await act(async () => guide().onGone?.());
    expect(fresh!.id).not.toBe(old.id);
    expect(publishing()).toMatchObject({ visible: true, recipeId: fresh!.id });
  });

  test("a recipe already on MuW for this account is not offered", async () => {
    const onMuw = written({ name: "Soup" });
    const left = written({ name: "Cake" });
    await act(async () => {
      keepPublished({
        id: onMuw.id,
        owner: SESSION.user.id,
        key: "rc5m8q2w7x3k",
        postId: "5b0e9c41-7a2d-4f36-8c1e-2d9f6a4b7e03",
        sent: "",
        photos: ["nutrition-my-recipe-mine-1-10.jpg"],
      });
    });
    await show();
    expect(screen.queryByTestId(`recipe-post-${onMuw.id}`)).toBeNull();
    expect(screen.getByTestId(`recipe-post-${left.id}`)).toBeOnTheScreen();
  });
});

describe("after the publishing", () => {
  test("published: the «+» closes and says so", async () => {
    const recipe = written();
    const onDone = await show();
    await fireEvent.press(screen.getByTestId(`recipe-post-${recipe.id}`));
    await act(async () => publishing()?.onDone(true));
    expect(onDone).toHaveBeenCalledWith(true);
    expect(publishing()?.visible).toBe(false);
  });

  test("not published: back on the list, the «+» stays", async () => {
    const recipe = written();
    const onDone = await show();
    await fireEvent.press(screen.getByTestId(`recipe-post-${recipe.id}`));
    await act(async () => publishing()?.onDone(false));
    expect(onDone).not.toHaveBeenCalled();
    expect(publishing()?.visible).toBe(false);
    expect(screen.getByTestId(`recipe-post-${recipe.id}`)).toBeOnTheScreen();
  });
});
