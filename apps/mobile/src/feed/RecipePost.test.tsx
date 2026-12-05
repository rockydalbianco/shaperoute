/**
 * A member's recipe posted, in the Feed (TASK-564 part C2, ADR-0442, the
 * user's «Sì, approvo» of 2026-12-05): its cover as wide as the post,
 * «Recipe», its name, its group and its numbers, counted by this phone;
 * who wrote it at the head, as on any post; a tap opens the recipe's page
 * of part C1.
 */
import list from "@shaperoute/shared-types/fixtures/community-recipes.json";
import feed from "@shaperoute/shared-types/fixtures/feed.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  CommunityRecipes,
  FeedPost as Post,
  RecipePosted,
  Session,
} from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { isFeedPage, isFeedPost } from "../api/feed";
import { postedNumbers } from "../nutrition/userRecipes/postedRecipe";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { FeedPost } from "./FeedPost";
import { forgetFeedMaps } from "./FeedMaps";
import { shownPost } from "./feedPosts";
import { postedRecipeOf, recipeOfPost, recipePostLine } from "./RecipePost";

jest.mock("../nutrition/userRecipes/userRecipesOn", () => ({ USER_RECIPES_ON: true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
// The page of a recipe is part C1's, with its own tests: here only that
// the post opens it, on this recipe.
jest.mock("../nutrition/userRecipes/UserRecipeSheet", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    UserRecipeSheet: ({
      visible,
      recipe,
    }: {
      visible: boolean;
      recipe: { id: string; author: { username: string }; photos: unknown[] } | null;
    }) =>
      visible && recipe !== null ? (
        <Text testID="recipe-page">
          {`page of ${recipe.id} by ${recipe.author.username}, ${recipe.photos.length} photo`}
        </Text>
      ) : null,
  };
});

const SESSION = session as Session;
const OWN = feed.posts[0] as Post;
const [RISOTTO] = (list as CommunityRecipes).recipes;

/** A recipe posted, as GET /feed gives it to an app that says `recipes`:
 * no activity, no line, the recipe and its photos. */
function recipePost(recipe: RecipePosted = RISOTTO.recipe): Post {
  return {
    ...OWN,
    id: RISOTTO.id,
    author: RISOTTO.author,
    title: null,
    place: null,
    shape: null,
    distance_m: 0,
    duration_s: 0,
    score: null,
    fidelity: null,
    activity: undefined,
    published_at: RISOTTO.published_at,
    photos: RISOTTO.photos,
    track_preview: [],
    description: null,
    source: "recipe",
    plan: null,
    routine: null,
    recipe,
  } as unknown as Post;
}

async function show(post: Post) {
  await render(
    <FollowsContext.Provider
      value={
        {
          apiUrl: "http://api",
          account: {
            state: { status: "signedIn", session: SESSION },
            sessionEnded: jest.fn(),
          },
          openProfile: jest.fn(),
        } as unknown as FollowsDoor
      }
    >
      <ActivitiesContext.Provider
        value={
          { owner: SESSION.user.id, total: 0, list: [] } as unknown as ActivitiesDoor
        }
      >
        <FeedPost post={shownPost(post)} width={358} onOpen={jest.fn()} />
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>,
  );
  await act(async () => {});
}

beforeEach(() => {
  forgetFeedMaps();
  global.fetch = jest.fn(async () =>
    Response.json({}, { status: 404 }),
  ) as unknown as typeof fetch;
});

test("the Feed reads a recipe posted as the API sends it: no activity, no line", () => {
  // GET /feed gives `activity: null` to a drawing without a run.
  const sent = { ...recipePost(), activity: null } as unknown as Post;
  expect(isFeedPost(sent)).toBe(true);
  expect(sent.activity).toBeUndefined();
  // A page with one in it is read whole, the runs beside it too.
  const page = { posts: [{ ...recipePost(), activity: null }, OWN], next: null };
  expect(isFeedPage(page)).toBe(true);
  // Any other drawing without an activity is still refused.
  expect(isFeedPost({ ...OWN, activity: null })).toBe(false);
});

test("the card of a recipe: its cover, «RECIPE», its name, its group and its numbers", async () => {
  await show(recipePost());
  const card = screen.getByTestId("feed-recipe-post");
  const tile = within(card).getByTestId("recipe-tile");
  expect(within(tile).getByText("RECIPE")).toBeOnTheScreen();
  expect(within(tile).getByText("Lemon risotto")).toBeOnTheScreen();
  expect(within(tile).getByText("First courses")).toBeOnTheScreen();
  // The calories are this phone's, from its table: never the server's.
  const numbers = postedNumbers(RISOTTO.recipe);
  expect(numbers).not.toBeNull();
  expect(within(tile).getByTestId("recipe-tile-line")).toHaveTextContent(
    `${numbers?.kcal} kcal per serving (est.) · 2 servings · 30 min`,
  );
  // The cover is the post's first photo, read with the account's token.
  const cover = within(tile).getByTestId("recipe-tile-cover", {
    includeHiddenElements: true,
  });
  expect(cover.props.source.uri).toBe(`http://api${RISOTTO.photos[0].url}`);
  expect(cover.props.source.headers.Authorization).toBe(`Bearer ${SESSION.token}`);
  expect(cover).toHaveStyle({ width: 358, height: 269 });
  // Who wrote it is the head of the post, as of any other.
  expect(within(card).getByTestId("feed-author")).toHaveTextContent(/ada/);
  // It was never a sport: no emoji of one beside the name.
  expect(screen.queryByTestId("feed-author-sport")).toBeNull();
  // Never run: no map, no numbers of a run.
  expect(screen.queryByTestId("feed-post")).toBeNull();
  // Its likes and comments, as any post.
  expect(within(card).getByTestId("post-like")).toBeOnTheScreen();
});

test("a screen reader hears the tile as one button, with all it says", async () => {
  await show(recipePost());
  expect(screen.getByTestId("recipe-tile")).toHaveProp(
    "accessibilityLabel",
    `Recipe. Lemon risotto. First courses. ${recipePostLine(RISOTTO.recipe)}`,
  );
  expect(screen.getByTestId("recipe-tile")).toHaveProp("accessibilityRole", "button");
});

test("a tap opens the recipe's page, with the post's id, author and photos", async () => {
  await show(recipePost());
  expect(screen.queryByTestId("recipe-page")).toBeNull();
  await fireEvent.press(screen.getByTestId("recipe-tile"));
  expect(screen.getByTestId("recipe-page")).toHaveTextContent(
    `page of ${RISOTTO.id} by ada, 1 photo`,
  );
});

test("a post with no photo read shows the dark in place of the cover", async () => {
  await show({ ...recipePost(), photos: [] } as unknown as Post);
  expect(screen.getByTestId("recipe-tile-no-cover")).toBeOnTheScreen();
  expect(
    screen.queryByTestId("recipe-tile-cover", { includeHiddenElements: true }),
  ).toBeNull();
});

describe("the line of numbers", () => {
  test("no ingredient of the list: no calories", () => {
    const typed: RecipePosted = {
      ...RISOTTO.recipe,
      ingredients: [{ text: "A handful of rice" }],
    };
    expect(recipePostLine(typed)).toBe("2 servings · 30 min");
  });

  test("no time said: none; one serving is «1 serving»", () => {
    const one: RecipePosted = {
      ...RISOTTO.recipe,
      servings: 1,
      prep_min: null,
      cook_min: null,
      ingredients: [{ text: "A handful of rice" }],
    };
    expect(recipePostLine(one)).toBe("1 serving");
  });

  test("preparation and cooking are said together", () => {
    const quick: RecipePosted = { ...RISOTTO.recipe, prep_min: 5, cook_min: null };
    expect(recipePostLine(quick)).toMatch(/ · 2 servings · 5 min$/);
  });
});

describe("the recipe of a post", () => {
  test("a recipe posted reads as the page of a recipe takes it", () => {
    expect(recipeOfPost(recipePost())).toEqual({
      id: RISOTTO.id,
      published_at: RISOTTO.published_at,
      author: RISOTTO.author,
      recipe: RISOTTO.recipe,
      photos: RISOTTO.photos,
    });
  });

  test("a post never published to others says the day it was made", () => {
    const post = { ...recipePost(), published_at: null } as unknown as Post;
    expect(recipeOfPost(post)?.published_at).toBe(post.started_at);
  });

  test("any other post, and a recipe that does not read, give none", () => {
    expect(recipeOfPost(OWN)).toBeNull();
    expect(postedRecipeOf({ source: "routine", recipe: RISOTTO.recipe })).toBeNull();
    expect(postedRecipeOf({ source: "recipe", recipe: { name: 3 } })).toBeNull();
    expect(postedRecipeOf({ source: "recipe", recipe: null })).toBeNull();
  });

  test("a recipe that does not read is not drawn as a recipe", async () => {
    await show({ ...recipePost(), recipe: { name: 3 } } as unknown as Post);
    expect(screen.queryByTestId("feed-recipe-post")).toBeNull();
  });
});
