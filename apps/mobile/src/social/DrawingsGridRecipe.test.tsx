import list from "@shaperoute/shared-types/fixtures/community-recipes.json";
import drawings from "@shaperoute/shared-types/fixtures/drawings.json";
import publicProfile from "@shaperoute/shared-types/fixtures/public-profile.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  CommunityRecipes,
  Drawing,
  DrawingsPage,
  Session,
} from "@shaperoute/shared-types";
import { fireEvent, render, screen, within } from "@testing-library/react-native";

import type { AccountOutcome } from "../api/accounts";
import { drawingPhotoSource, drawingThumbSource } from "../api/drawings";
import { forgetFeedMaps } from "../feed/FeedMaps";
import { DrawingsContext, type DrawingsDoor } from "./drawingsDoor";
import { DrawingsGrid } from "./DrawingsGrid";
import { RECIPE_GRID_TILE_TEST_ID } from "./RecipeGridTile";

// A member's recipe posted in the grid of a profile (TASK-564 part C2,
// ADR-0442, the user's «Sì, approvo» of 2026-12-05): a cell of its own,
// its cover with «Recipe» and its name, opened by a tap as every drawing
// is; one that cannot be read, or met while the users' recipes are off,
// is left out, never shown as an empty line. The grid stands as on a
// member's profile: the drawings' door only, no follows' door around it
// (screens/ProfileLayer.tsx), and the cover is read all the same.

// The switch, turned by each test.
const mockSwitch = { on: true };
jest.mock("../nutrition/userRecipes/userRecipesOn", () => ({
  get USER_RECIPES_ON() {
    return mockSwitch.on;
  },
}));

/** The tile is hidden from a screen reader: the cell's words are heard. */
const HIDDEN = { includeHiddenElements: true };

const SESSION = session as Session;
const [HEART] = drawings.drawings as Drawing[];
const [RISOTTO] = (list as CommunityRecipes).recipes;
const ID = publicProfile.public_id;

/** A recipe posted as GET /users/{id}/drawings answers it to an app that
 * says `recipes`: no line, the recipe and its photos. */
function recipePost(): Drawing {
  return {
    ...structuredClone(HEART),
    id: RISOTTO.id,
    title: null,
    description: null,
    distance_m: 0,
    duration_s: 0,
    track_preview: [],
    photos: structuredClone(RISOTTO.photos),
    source: "recipe",
    plan: null,
    routine: null,
    recipe: structuredClone(RISOTTO.recipe),
  } as unknown as Drawing;
}

function door(drawn: Drawing[]) {
  const answer: AccountOutcome<DrawingsPage> = {
    kind: "ok",
    value: { drawings: drawn, next: null, total: drawn.length },
  };
  const value: DrawingsDoor = {
    publicKeys: new Set(),
    refreshMine: () => {},
    choiceOf: async () => null,
    choose: async () => null,
    photosOf: () => [],
    keepPhotoOf: () => false,
    removePhotoOf: () => {},
    orderOf: () => null,
    keepOrderOf: () => false,
    photoSource: (photo) => drawingPhotoSource("http://api", SESSION.token, photo),
    thumbSource: (photo) => drawingThumbSource("http://api", SESSION.token, photo),
    pageOf: jest.fn(async () => answer),
    opening: null,
    openProblem: null,
    open: jest.fn(),
    opened: null,
    back: () => {},
    leave: () => {},
  };
  return { value, open: value.open as jest.Mock };
}

async function show(value: DrawingsDoor) {
  await render(
    <DrawingsContext.Provider value={value}>
      <DrawingsGrid publicId={ID} own={false} />
    </DrawingsContext.Provider>,
  );
  return screen.findAllByTestId("drawing-cell");
}

beforeEach(() => {
  mockSwitch.on = true;
  forgetFeedMaps();
});

test("the cell of a recipe shows its cover, «Recipe» and its name; a tap opens it", async () => {
  const post = recipePost();
  const { value, open } = door([post, HEART]);
  const cells = await show(value);
  expect(cells).toHaveLength(2);
  // One tile, in the cell of the recipe only.
  const tiles = screen.getAllByTestId(RECIPE_GRID_TILE_TEST_ID, HIDDEN);
  expect(tiles).toHaveLength(1);
  expect(within(tiles[0]).getByText("Recipe", HIDDEN)).toBeTruthy();
  expect(within(tiles[0]).getByText("Lemon risotto", HIDDEN)).toBeTruthy();
  // Its cover is the thumbnail of the post's first photo, with the token.
  const cover = within(tiles[0]).getByTestId("recipe-grid-cover", HIDDEN);
  expect(cover.props.source.uri).toBe(`http://api${RISOTTO.photos[0].url}&size=thumb`);
  expect(cover.props.source.headers.Authorization).toBe(`Bearer ${SESSION.token}`);
  // A screen reader hears the recipe's name, not the day it was posted.
  expect(cells[0]).toHaveProp("accessibilityLabel", "Lemon risotto, open on the map");
  await fireEvent.press(cells[0]);
  expect(open).toHaveBeenCalledWith(post);
});

test("a thumbnail that cannot be read: the photo itself, asked for once", async () => {
  const { value } = door([recipePost()]);
  await show(value);
  const cover = () => screen.getByTestId("recipe-grid-cover", HIDDEN);
  await fireEvent(cover(), "error");
  expect(cover().props.source.uri).toBe(`http://api${RISOTTO.photos[0].url}`);
  expect(cover().props.onError).toBeUndefined();
});

test("with nobody signed in the door reads no photo: the words on the dark", async () => {
  const { value } = door([recipePost()]);
  await show({ ...value, photoSource: () => null, thumbSource: () => null });
  const tile = screen.getByTestId(RECIPE_GRID_TILE_TEST_ID, HIDDEN);
  expect(within(tile).queryByTestId("recipe-grid-cover", HIDDEN)).toBeNull();
});

test("a recipe with no photo read has its words on the dark", async () => {
  const post = { ...recipePost(), photos: [] } as unknown as Drawing;
  const { value } = door([post]);
  await show(value);
  const tile = screen.getByTestId(RECIPE_GRID_TILE_TEST_ID, HIDDEN);
  expect(within(tile).getByText("Lemon risotto", HIDDEN)).toBeTruthy();
  expect(within(tile).queryByTestId("recipe-grid-cover", HIDDEN)).toBeNull();
});

test("a recipe that cannot be read has no cell; the drawings beside it stay", async () => {
  const post = { ...recipePost(), recipe: { name: 3 } } as unknown as Drawing;
  const { value } = door([post, HEART]);
  const cells = await show(value);
  expect(cells).toHaveLength(1);
  expect(screen.queryByTestId(RECIPE_GRID_TILE_TEST_ID, HIDDEN)).toBeNull();
});

test("off, a recipe has no cell: the grid is the one of before", async () => {
  mockSwitch.on = false;
  const { value } = door([recipePost(), HEART]);
  const cells = await show(value);
  expect(cells).toHaveLength(1);
  expect(screen.queryByTestId(RECIPE_GRID_TILE_TEST_ID, HIDDEN)).toBeNull();
});
