import list from "@shaperoute/shared-types/fixtures/community-recipes.json";
import detail from "@shaperoute/shared-types/fixtures/drawing-details-photos.json";
import planExample from "@shaperoute/shared-types/fixtures/message-post-plan.json";
import recipeExample from "@shaperoute/shared-types/fixtures/message-post-recipe.json";
import postExample from "@shaperoute/shared-types/fixtures/message-post.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  CommunityRecipe,
  DrawingDetail,
  Message,
  MessageAttachment,
  MessagePostCard,
  MessagesPage,
  Person,
  Session,
} from "@shaperoute/shared-types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { AccountState } from "../account/useAccount";
import { DrawingsContext, type DrawingsDoor } from "../social/drawingsDoor";
import { ConversationScreen } from "./ConversationScreen";
import { MessageRecipe, opensRecipe, recipeOfDrawing } from "./MessageRecipe";
import { MessagesContext, type MessagesDoor } from "./messagesDoor";

// A recipe a member published, opened from its card in a message (TASK-564
// part D, ADR-0442): the card has its name and its cover only, so its post
// is read whole and shown on the page of a recipe; gone since, it says so.

jest.mock("../nutrition/userRecipes/userRecipesOn", () => ({ USER_RECIPES_ON: true }));
jest.mock("../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock("react-native/Libraries/Modal/Modal", () => ({
  __esModule: true,
  default: jest.requireActual("./dismissingModal").default,
}));
jest.mock("expo-file-system", () =>
  jest.requireActual("../nutrition/photo/memoryDisk").memoryDisk(),
);

const URL = "http://api";
const SESSION = session as Session;
const signedIn: AccountState = { status: "signedIn", session: SESSION };
const [risotto] = (list as { recipes: CommunityRecipe[] }).recipes;
const CARD: MessagePostCard = {
  ...(recipeExample as MessagePostCard),
  id: risotto.id,
  name: risotto.recipe.name,
};
/** The post of the recipe, as GET /drawings/{id} answers it. */
const POST = {
  ...(detail as unknown as DrawingDetail),
  id: risotto.id,
  published_at: risotto.published_at,
  author: risotto.author,
  source: "recipe",
  recipe: risotto.recipe,
  photos: risotto.photos,
} as unknown as DrawingDetail;

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

test("only the card of a recipe opens the page of a recipe", () => {
  expect(opensRecipe(CARD)).toBe(true);
  expect(opensRecipe(planExample as MessagePostCard)).toBe(false);
  expect(opensRecipe({ source: null })).toBe(false);
  // An API of before sends no source.
  expect(opensRecipe({})).toBe(false);
});

test("the post of a recipe is what its page takes; any other post is none", () => {
  expect(recipeOfDrawing(POST)).toEqual(risotto);
  // A recipe that waits for its first photo is not published.
  expect(recipeOfDrawing({ ...POST, published_at: null })).toBeNull();
  expect(recipeOfDrawing(detail as unknown as DrawingDetail)).toBeNull();
});

function recipeDoor(fetchFn: jest.Mock) {
  return {
    baseUrl: URL,
    session: SESSION,
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  };
}

test("the recipe is read whole by its post's id and shown on its page", async () => {
  const fetchFn = jest.fn(async (input: string) =>
    input === `${URL}/drawings/${risotto.id}`
      ? Response.json(POST)
      : Response.json({ reactions: [], comments: [], next: null }),
  );
  const onClose = jest.fn();
  const onProblem = jest.fn();
  await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <MessageRecipe
        postId={risotto.id}
        apiUrl={URL}
        token={SESSION.token}
        apiKey={null}
        fetchFn={fetchFn as unknown as typeof fetch}
        onClose={onClose}
        onProblem={onProblem}
        door={recipeDoor(fetchFn)}
      />
    </SafeAreaProvider>,
  );
  expect(await screen.findByTestId("user-recipe-sheet")).toBeOnTheScreen();
  expect(await screen.findByText(risotto.recipe.name)).toBeOnTheScreen();
  expect(screen.getByText("Written by a user, not checked by MuW.")).toBeOnTheScreen();
  const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe(`${URL}/drawings/${risotto.id}`);
  expect((init.headers as Record<string, string>).Authorization).toBe(
    `Bearer ${SESSION.token}`,
  );
  expect(onProblem).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});

test("a recipe gone since says the post is no longer available and opens nothing", async () => {
  const fetchFn = jest.fn(async () =>
    Response.json(
      { error: { code: "http_error", message: "No drawing with this id." } },
      { status: 404 },
    ),
  );
  const onClose = jest.fn();
  const onProblem = jest.fn();
  await render(
    <MessageRecipe
      postId={risotto.id}
      apiUrl={URL}
      token={SESSION.token}
      apiKey={null}
      fetchFn={fetchFn as unknown as typeof fetch}
      onClose={onClose}
      onProblem={onProblem}
      door={recipeDoor(fetchFn)}
    />,
  );
  await waitFor(() =>
    expect(onProblem).toHaveBeenCalledWith("This post is no longer available."),
  );
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(risotto.recipe.name)).toBeNull();
});

test("without a connection it says so", async () => {
  const fetchFn = jest.fn(async () => {
    throw new TypeError("Network request failed");
  });
  const onProblem = jest.fn();
  await render(
    <MessageRecipe
      postId={risotto.id}
      apiUrl={URL}
      token={SESSION.token}
      apiKey={null}
      fetchFn={fetchFn as unknown as typeof fetch}
      onClose={jest.fn()}
      onProblem={onProblem}
      door={recipeDoor(fetchFn)}
    />,
  );
  await waitFor(() =>
    expect(onProblem).toHaveBeenCalledWith(
      "No connection. Try again when you are online.",
    ),
  );
});

test("the card of a recipe touched in a conversation asks its post, not the map", async () => {
  // The page of the conversation, with a recipe in place of the run.
  const example = postExample as unknown as MessagesPage;
  const [shown] = example.messages as [Message, Message];
  const page = {
    ...example,
    messages: [
      {
        ...shown,
        attachment: { ...(shown.attachment as MessageAttachment), post: CARD },
      },
    ],
    next: null,
  } as unknown as MessagesPage;
  const asked: string[] = [];
  const fetchFn = jest.fn(async (input: string) => {
    const url = input.replace(URL, "");
    asked.push(url);
    if (url.endsWith("/read")) {
      return new Response(null, { status: 204 });
    }
    if (url === `/drawings/${risotto.id}`) {
      return Response.json(POST);
    }
    return url.includes("/messages?")
      ? Response.json(page)
      : Response.json({ reactions: [], comments: [], next: null });
  }) as unknown as typeof fetch;
  const open = jest.fn();
  const messages: MessagesDoor = {
    apiUrl: URL,
    account: { state: signedIn, sessionEnded: jest.fn() },
    screen: null,
    openList: jest.fn(),
    openConversation: jest.fn(),
    back: jest.fn(),
    close: jest.fn(),
    unread: { unread: 0, requests: 0 },
    recount: jest.fn(),
  };
  await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <DrawingsContext.Provider value={{ open } as unknown as DrawingsDoor}>
        <MessagesContext.Provider value={messages}>
          <ConversationScreen
            person={example.person as Person}
            onBack={jest.fn()}
            fetchFn={fetchFn}
            apiKey={null}
            everyMs={3_600_000}
          />
        </MessagesContext.Provider>
      </DrawingsContext.Provider>
    </SafeAreaProvider>,
  );
  expect(await screen.findByText("Recipe by cleo_draws")).toBeOnTheScreen();
  expect(screen.getByTestId("message-post-cover")).toBeOnTheScreen();
  await fireEvent.press(screen.getByText(risotto.recipe.name));
  await waitFor(() => expect(asked).toContain(`/drawings/${risotto.id}`));
  // The conversation stays under the page of the recipe: nothing on the map.
  expect(open).not.toHaveBeenCalled();
  expect(messages.close).not.toHaveBeenCalled();
});
