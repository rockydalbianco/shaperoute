import list from "@shaperoute/shared-types/fixtures/community-recipes.json";
import drawingDetailsPhotos from "@shaperoute/shared-types/fixtures/drawing-details-photos.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  CommunityRecipes,
  DrawingDetail,
  Session,
} from "@shaperoute/shared-types";
import { fireEvent, render, screen, within } from "@testing-library/react-native";

import type { AccountState } from "../account/useAccount";
import { isDrawingDetail } from "../api/drawings";
import { MessagesContext, type MessagesDoor } from "../messages/messagesDoor";
import { DrawingCard } from "./DrawingCard";
import { DrawingsContext, type DrawingsDoor } from "./drawingsDoor";

jest.mock("../nutrition/userRecipes/userRecipesOn", () => ({ USER_RECIPES_ON: true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
// The page of a recipe is part C1's, with its own tests.
jest.mock("../nutrition/userRecipes/UserRecipeSheet", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    UserRecipeSheet: ({
      visible,
      recipe,
    }: {
      visible: boolean;
      recipe: { id: string; author: { username: string } } | null;
    }) =>
      visible && recipe !== null ? (
        <Text testID="recipe-page">{`page of ${recipe.id} by ${recipe.author.username}`}</Text>
      ) : null,
  };
});

// A member's recipe posted, opened from a profile, a notification or a
// link with this card (TASK-564 part C2, the user's «Sì, approvo» of
// 2026-12-05): the card of the Feed, its cover with its numbers, in place
// of the strip of photos; the recipe whole at a tap; nothing of a run, and
// no «Send to a friend» until part D.

const signedIn: AccountState = { status: "signedIn", session: session as Session };
const [RISOTTO] = (list as CommunityRecipes).recipes;

function messages(): MessagesDoor {
  return {
    apiUrl: "http://api",
    account: { state: signedIn, sessionEnded: jest.fn() },
    screen: null,
    openList: jest.fn(),
    openConversation: jest.fn(),
    back: jest.fn(),
    close: jest.fn(),
    unread: { unread: 0, requests: 0 },
    recount: jest.fn(),
  };
}

/** The door of the drawings: only the photos are read here. */
const drawingsDoor = {
  photoSource: (photo: { url: string }) => ({ uri: `http://api${photo.url}` }),
} as unknown as DrawingsDoor;

/** A recipe posted as GET /drawings/{id} answers it to an app that says
 * `recipes`: no activity, no line. */
function examplePost(author = RISOTTO.author): DrawingDetail {
  const read: unknown = {
    ...structuredClone(drawingDetailsPhotos),
    id: RISOTTO.id,
    author: { ...structuredClone(drawingDetailsPhotos.author), ...author },
    title: null,
    description: null,
    activity: null,
    distance_m: 0,
    duration_s: 0,
    track: [],
    photos: structuredClone(RISOTTO.photos),
    source: "recipe",
    plan: null,
    routine: null,
    recipe: structuredClone(RISOTTO.recipe),
  };
  if (!isDrawingDetail(read)) {
    throw new Error("the example post is not read");
  }
  return read;
}

async function show(drawing: DrawingDetail) {
  await render(
    <MessagesContext.Provider value={messages()}>
      <DrawingsContext.Provider value={drawingsDoor}>
        <DrawingCard
          drawing={drawing}
          onBack={jest.fn()}
          onStart={jest.fn()}
          onDrawAgain={jest.fn()}
          onEditDrawing={jest.fn()}
        />
      </DrawingsContext.Provider>
    </MessagesContext.Provider>,
  );
  // The tile takes the card's width once it is laid out.
  await fireEvent(screen.getByTestId("drawing-recipe"), "layout", {
    nativeEvent: { layout: { width: 358, height: 0, x: 0, y: 0 } },
  });
}

test("the card of a recipe shows the tile of the Feed, and no run's buttons", async () => {
  await show(examplePost());
  const tile = screen.getByTestId("recipe-tile");
  expect(within(tile).getByText("RECIPE")).toBeOnTheScreen();
  expect(within(tile).getByText("Lemon risotto")).toBeOnTheScreen();
  expect(within(tile).getByText("First courses")).toBeOnTheScreen();
  expect(within(tile).getByTestId("recipe-tile-line")).toHaveTextContent(
    /kcal per serving \(est\.\) · 2 servings · 30 min$/,
  );
  // The cover in the tile, as wide as the card; no strip of photos beside.
  const cover = within(tile).getByTestId("recipe-tile-cover", {
    includeHiddenElements: true,
  });
  expect(cover.props.source.uri).toBe(`http://api${RISOTTO.photos[0].url}`);
  expect(cover).toHaveStyle({ width: 358 });
  expect(screen.queryByLabelText("Photo 1")).toBeNull();
  // Nothing of a run.
  expect(screen.queryByTestId("imported-mark")).toBeNull();
  expect(screen.queryByText(/^0(\.0)? (km|mi)$/)).toBeNull();
  expect(screen.queryByText(/ · 0(\.0)? (km|mi)$/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Export GPX" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Draw it near me" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Edit the drawing" })).toBeNull();
  // Not sent to a friend, until part D.
  expect(screen.queryByRole("button", { name: "Send to a friend" })).toBeNull();
  expect(screen.getByRole("button", { name: "Back to the profile" })).toBeOnTheScreen();
});

test("tapped, the recipe opens whole, on the page of a recipe", async () => {
  await show(examplePost());
  await fireEvent.press(screen.getByTestId("recipe-tile"));
  expect(screen.getByTestId("recipe-page")).toHaveTextContent(
    `page of ${RISOTTO.id} by ada`,
  );
});

test("one's own recipe has no «Send to a friend» either", async () => {
  const me = (session as Session).user;
  await show(
    examplePost({ public_id: me.public_id ?? "", username: me.username ?? "me" }),
  );
  expect(screen.getByTestId("recipe-tile")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Send to a friend" })).toBeNull();
});
