import myPost from "@shaperoute/shared-types/fixtures/my-recipe-post.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { MyRecipePost, Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { answers, apiError } from "../../account/testing";
import { MessagesContext, type MessagesDoor } from "../../messages/messagesDoor";
import type { MemoryDisk } from "../photo/memoryDisk";
import { tableFood } from "../recipeMath";
import { MyRecipePublish, PublishRecipeFlow } from "./MyRecipePublish";
import type { MyRecipe } from "./myRecipes";
import { forgetPublishedRecipes, publishedOf } from "./publishedRecipes";
import type { RecipeDoor } from "./publishRecipe";
import {
  forgetMyRecipes,
  startMyRecipe,
  withNewPhotos,
  writeMyRecipe,
} from "./useMyRecipes";

// Publishing from the row of «My recipes» (TASK-564 part C1, the user's
// choices of 2026-12-05): the rules the first time, once; after that a
// question; then «Your recipe is on MuW.» or why not.

jest.mock("./userRecipesOn", () => ({ USER_RECIPES_ON: true }));
jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("../photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");
const URL = "http://api";
const SESSION = session as Session;
const OWNER = SESSION.user.id;
const KEY = "rc5m8q2w7x3k";
const POST = myPost as MyRecipePost;
const WAITING: MyRecipePost = { ...POST, published_at: null, photos: [] };
const PASTA = tableFood("usda-169736")!;
const NOT_YET = { status: 200, body: { accepted_at: null } };
const ACCEPTED = { status: 200, body: { accepted_at: "2026-12-05T12:00:00Z" } };
const SENT = [
  { status: 200, body: WAITING },
  { status: 200, body: POST },
];

afterEach(async () => {
  await act(async () => {
    forgetMyRecipes();
    forgetPublishedRecipes();
  });
  disk.files.clear();
});

/** A whole recipe, written on the phone. */
function written(more: Partial<MyRecipe> = {}): MyRecipe {
  const recipe: MyRecipe = {
    ...withNewPhotos(startMyRecipe("en"), ["QUJD"], 10).recipe,
    name: "Grandma's pasta",
    group: "first",
    ingredients: [{ key: PASTA.key, grams: 160 }],
    steps: ["Boil the pasta."],
    ...more,
  };
  writeMyRecipe(recipe);
  return recipe;
}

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

function calls(fetchFn: jest.Mock): string[] {
  return fetchFn.mock.calls.map(
    ([url, init]: [string, RequestInit]) => `${init.method} ${url.replace(URL, "")}`,
  );
}

/** The messages as the app has them around every page, with who is in. */
function messagesDoor(over: Partial<MessagesDoor> = {}): MessagesDoor {
  return {
    apiUrl: URL,
    account: {
      state: { status: "signedIn", session: SESSION },
      sessionEnded: jest.fn(),
    },
    screen: null,
    openList: jest.fn(),
    openConversation: jest.fn(),
    back: jest.fn(),
    close: jest.fn(),
    unread: { unread: 0, requests: 0 },
    recount: jest.fn(),
    ...over,
  };
}

describe("«Send it to a friend», once the recipe is on MuW (part D)", () => {
  const ADA = {
    public_id: "8c1f7a52-3d4e-4b9a-9f61-2a7c0e5d9b13",
    username: "Ada_runs",
    photo: null,
  };

  test("it sends the recipe's post as a pointer to the friend chosen", async () => {
    const recipe = written();
    const fetchFn = jest.fn(async (input: string, init?: RequestInit) => {
      const url = input.replace(URL, "");
      const method = init?.method ?? "GET";
      if (url === "/me/recipe-rules") {
        return Response.json(ACCEPTED.body);
      }
      if (method === "PUT" && url === `/me/recipe-posts/${KEY}`) {
        return Response.json(WAITING);
      }
      if (method === "PUT" && url === `/me/recipe-posts/${KEY}/photos/1`) {
        return Response.json(POST);
      }
      if (url.startsWith("/me/conversations")) {
        return Response.json({ conversations: [], next: null });
      }
      if (url.startsWith("/me/following")) {
        return Response.json({ people: [ADA], next: null, total: 1 });
      }
      if (
        method === "POST" &&
        url.includes(`/conversations/${ADA.public_id}/messages`)
      ) {
        return Response.json({}, { status: 201 });
      }
      return Response.json({}, { status: 404 });
    });
    await render(
      <MessagesContext.Provider value={messagesDoor()}>
        <PublishRecipeFlow
          visible
          recipeId={recipe.id}
          onDone={jest.fn()}
          door={door(fetchFn)}
        />
      </MessagesContext.Provider>,
    );
    await fireEvent.press(await screen.findByTestId("publish-yes"));
    const done = await screen.findByTestId("publish-done");
    expect(done).toHaveTextContent("Your recipe is on MuW.Send it to a friendClose");

    await fireEvent.press(screen.getByTestId("publish-send"));
    await fireEvent.press(await screen.findByText("Ada_runs"));
    await waitFor(() =>
      expect(
        fetchFn.mock.calls.some(
          ([url, init]) =>
            String(url).includes(`/conversations/${ADA.public_id}/messages`) &&
            init?.method === "POST",
        ),
      ).toBe(true),
    );
    const [, sent] = fetchFn.mock.calls.find(
      ([url, init]) =>
        String(url).includes(`/conversations/${ADA.public_id}/messages`) &&
        init?.method === "POST",
    ) as [string, RequestInit];
    // The message carries the post's id and nothing of the recipe.
    expect(JSON.parse(String(sent.body)).attachment).toEqual({ post_id: POST.id });
  });

  test("with an API older than the messages there is no such button", async () => {
    const recipe = written();
    const fetchFn = answers(ACCEPTED, ...SENT);
    await render(
      <MessagesContext.Provider value={messagesDoor({ unread: null })}>
        <PublishRecipeFlow
          visible
          recipeId={recipe.id}
          onDone={jest.fn()}
          door={door(fetchFn)}
        />
      </MessagesContext.Provider>,
    );
    await fireEvent.press(await screen.findByTestId("publish-yes"));
    expect(await screen.findByTestId("publish-done")).toHaveTextContent(
      "Your recipe is on MuW.Close",
    );
    expect(screen.queryByTestId("publish-send")).toBeNull();
  });
});

describe("the sheet of publishing", () => {
  test("the first time it shows the rules, once; «I agree» publishes at once", async () => {
    const recipe = written();
    const fetchFn = answers(NOT_YET, ACCEPTED, ...SENT);
    const onDone = jest.fn();
    await render(
      <PublishRecipeFlow
        visible
        recipeId={recipe.id}
        onDone={onDone}
        door={door(fetchFn)}
      />,
    );
    const rules = await screen.findByTestId("recipe-rules");
    expect(rules).toHaveTextContent(
      [
        "Before you publish",
        "Everyone who uses MuW will see your recipe, with your name.",
        "•Publish only recipes and photos that are yours.",
        "•Nothing copied from websites or books.",
        "•Nothing offensive.",
        "•No health or diet promises.",
        "MuW can hide a recipe that is reported.",
        "Cancel",
        "I agree",
      ].join(""),
    );
    expect(calls(fetchFn)).toEqual(["GET /me/recipe-rules"]);

    await fireEvent.press(screen.getByTestId("rules-agree"));
    const done = await screen.findByTestId("publish-done");
    expect(done).toHaveTextContent("Your recipe is on MuW.Close");
    expect(calls(fetchFn)).toEqual([
      "GET /me/recipe-rules",
      "PUT /me/recipe-rules",
      `PUT /me/recipe-posts/${KEY}`,
      `PUT /me/recipe-posts/${KEY}/photos/1`,
    ]);
    // «Send it to a friend» (part D) needs the messages around the sheet.
    expect(screen.queryByText("Send it to a friend")).toBeNull();
    await fireEvent.press(screen.getByTestId("publish-close"));
    expect(onDone).toHaveBeenCalledWith(true);
  });

  test("«Cancel» on the rules: nothing is accepted, nothing is sent", async () => {
    const recipe = written();
    const fetchFn = answers(NOT_YET);
    const onDone = jest.fn();
    await render(
      <PublishRecipeFlow
        visible
        recipeId={recipe.id}
        onDone={onDone}
        door={door(fetchFn)}
      />,
    );
    await fireEvent.press(await screen.findByTestId("rules-cancel"));
    expect(onDone).toHaveBeenCalledWith(false);
    expect(calls(fetchFn)).toEqual(["GET /me/recipe-rules"]);
    expect(publishedOf(recipe.id, OWNER)).toBeNull();
  });

  test("«I agree» did not go: the rules stay, with why", async () => {
    const recipe = written();
    const fetchFn = answers(NOT_YET, new Error("offline"));
    await render(
      <PublishRecipeFlow
        visible
        recipeId={recipe.id}
        onDone={jest.fn()}
        door={door(fetchFn)}
      />,
    );
    await fireEvent.press(await screen.findByTestId("rules-agree"));
    expect(await screen.findByTestId("rules-problem")).toHaveTextContent(
      "No connection. Try again when you are online.",
    );
    expect(screen.getByTestId("recipe-rules")).toBeOnTheScreen();
  });

  test("with the rules accepted before, a question says who will see the recipe", async () => {
    const recipe = written();
    const fetchFn = answers(ACCEPTED, ...SENT);
    const onDone = jest.fn();
    await render(
      <PublishRecipeFlow
        visible
        recipeId={recipe.id}
        onDone={onDone}
        door={door(fetchFn)}
      />,
    );
    expect(await screen.findByTestId("publish-ask")).toHaveTextContent(
      "Publish this recipe? Everyone who uses MuW will see it, with your name.CancelPublish",
    );
    expect(screen.queryByTestId("recipe-rules")).toBeNull();
    expect(screen.queryByTestId("publish-own-foods")).toBeNull();
    await fireEvent.press(screen.getByTestId("publish-yes"));
    expect(await screen.findByTestId("publish-done")).toBeOnTheScreen();
    expect(publishedOf(recipe.id, OWNER)!.postId).toBe(POST.id);
  });

  test("«Cancel» on the question sends nothing", async () => {
    const recipe = written();
    const fetchFn = answers(ACCEPTED);
    const onDone = jest.fn();
    await render(
      <PublishRecipeFlow
        visible
        recipeId={recipe.id}
        onDone={onDone}
        door={door(fetchFn)}
      />,
    );
    await fireEvent.press(await screen.findByTestId("publish-cancel"));
    expect(onDone).toHaveBeenCalledWith(false);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  test("a food the user added: the sheet says it goes as a written line", async () => {
    const recipe = written({
      ingredients: [
        { key: PASTA.key, grams: 160 },
        { key: "own-1", grams: 80, ownName: "Grandma's sauce" },
      ],
    });
    await render(
      <PublishRecipeFlow
        visible
        recipeId={recipe.id}
        onDone={jest.fn()}
        door={door(answers(ACCEPTED))}
      />,
    );
    await screen.findByTestId("publish-ask");
    expect(screen.getByTestId("publish-own-foods")).toHaveTextContent(
      "Foods you added yourself are published as written lines: for others they are not counted in the calories.",
    );
  });

  test("words that can't be used: the sheet says where to look, and «Try again» asks again", async () => {
    const recipe = written();
    const fetchFn = answers(
      ACCEPTED,
      { status: 422, body: apiError("comment_rejected") },
      ACCEPTED,
    );
    const onDone = jest.fn();
    await render(
      <PublishRecipeFlow
        visible
        recipeId={recipe.id}
        onDone={onDone}
        door={door(fetchFn)}
      />,
    );
    await fireEvent.press(await screen.findByTestId("publish-yes"));
    expect(await screen.findByTestId("publish-words")).toHaveTextContent(
      "This recipe can't be published: its name, a hand-typed ingredient or a step has words that can't be used. Change them and try again.",
    );
    await fireEvent.press(screen.getByText("Try again"));
    expect(await screen.findByTestId("publish-ask")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("publish-cancel"));
    expect(onDone).toHaveBeenCalledWith(false);
  });

  test("nobody is in: the sheet says to log in", async () => {
    const recipe = written();
    const fetchFn = answers();
    await render(
      <PublishRecipeFlow
        visible
        recipeId={recipe.id}
        onDone={jest.fn()}
        door={door(fetchFn, { session: null })}
      />,
    );
    expect(await screen.findByTestId("publish-words")).toHaveTextContent(
      "Log in to publish your recipe.",
    );
    expect(screen.queryByText("Try again")).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  test("a later photo did not go: the recipe is on MuW and the sheet offers to try again", async () => {
    const recipe = withNewPhotos(written(), ["QUJD"], 20).recipe;
    await act(async () => {
      writeMyRecipe(recipe);
    });
    expect(recipe.photos).toHaveLength(2);
    const fetchFn = answers(
      ACCEPTED,
      ...SENT,
      new Error("offline"),
      { status: 200, body: POST },
      { status: 200, body: POST },
      { status: 204 },
      { status: 204 },
    );
    const onDone = jest.fn();
    await render(
      <PublishRecipeFlow
        visible
        recipeId={recipe.id}
        onDone={onDone}
        door={door(fetchFn)}
      />,
    );
    await fireEvent.press(await screen.findByTestId("publish-yes"));
    expect(await screen.findByTestId("publish-left")).toHaveTextContent(
      "The recipe is on MuW, but a photo could not be sent. Try again.",
    );
    await fireEvent.press(screen.getByTestId("publish-again"));
    await screen.findByTestId("publish-done");
    expect(screen.queryByTestId("publish-left")).toBeNull();
    expect(calls(fetchFn).slice(4, 6)).toEqual([
      `PUT /me/recipe-posts/${KEY}`,
      `PUT /me/recipe-posts/${KEY}/photos/2`,
    ]);
    await fireEvent.press(screen.getByTestId("publish-close"));
    expect(onDone).toHaveBeenCalledWith(true);
  });
});

describe("the row of «My recipes»", () => {
  test("a draft says nothing of MuW", async () => {
    const draft = written({ name: "" });
    await render(<MyRecipePublish recipe={draft} door={door(answers())} />);
    expect(screen.toJSON()).toBeNull();
  });

  test("a whole recipe offers «Publish», which opens the sheet", async () => {
    const recipe = written();
    await render(<MyRecipePublish recipe={recipe} door={door(answers(ACCEPTED))} />);
    expect(screen.getByTestId(`my-recipe-${recipe.id}-muw`)).toHaveTextContent(
      "Publish",
    );
    await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-publish`));
    expect(await screen.findByTestId("publish-ask")).toBeOnTheScreen();
  });

  test("a recipe with no photo says what is missing, and sends nothing", async () => {
    const recipe = written({ photos: [] });
    const fetchFn = answers();
    await render(<MyRecipePublish recipe={recipe} door={door(fetchFn)} />);
    await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-publish`));
    expect(screen.getByTestId(`my-recipe-${recipe.id}-said`)).toHaveTextContent(
      "You need at least one photo to publish the recipe.",
    );
    expect(fetchFn).not.toHaveBeenCalled();
    expect(screen.queryByTestId("publish-busy")).toBeNull();
  });

  test("published, it says «On MuW»; changed, «Update on MuW» sends it with no question", async () => {
    const recipe = written();
    const fetchFn = answers(
      ACCEPTED,
      ...SENT,
      { status: 200, body: POST },
      { status: 204 },
      { status: 204 },
      { status: 204 },
    );
    const view = await render(<MyRecipePublish recipe={recipe} door={door(fetchFn)} />);
    await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-publish`));
    await fireEvent.press(await screen.findByTestId("publish-yes"));
    await fireEvent.press(await screen.findByTestId("publish-close"));
    expect(screen.getByTestId(`my-recipe-${recipe.id}-on-muw`)).toHaveTextContent(
      "On MuW",
    );
    expect(screen.queryByTestId(`my-recipe-${recipe.id}-update`)).toBeNull();
    expect(screen.queryByTestId(`my-recipe-${recipe.id}-publish`)).toBeNull();

    const changed: MyRecipe = { ...recipe, name: "Grandma's best pasta" };
    await act(async () => {
      writeMyRecipe(changed);
    });
    await view.rerender(<MyRecipePublish recipe={changed} door={door(fetchFn)} />);
    expect(screen.getByTestId(`my-recipe-${recipe.id}-on-muw`)).toHaveTextContent(
      "On MuW · Changed after publishing.",
    );
    await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-update`));
    // No rules, no question: it goes.
    await screen.findByTestId("publish-done");
    expect(calls(fetchFn)[3]).toBe(`PUT /me/recipe-posts/${KEY}`);
    expect(calls(fetchFn).filter((call) => call.includes("recipe-rules"))).toHaveLength(
      1,
    );
    await fireEvent.press(screen.getByTestId("publish-close"));
    expect(screen.getByTestId(`my-recipe-${recipe.id}-on-muw`)).toHaveTextContent(
      /^On MuW$/,
    );
  });

  test("«Remove from MuW» asks once, then the recipe leaves MuW and stays on the phone", async () => {
    const recipe = written();
    const fetchFn = answers(ACCEPTED, ...SENT, new Error("offline"), { status: 204 });
    await render(<MyRecipePublish recipe={recipe} door={door(fetchFn)} />);
    await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-publish`));
    await fireEvent.press(await screen.findByTestId("publish-yes"));
    await fireEvent.press(await screen.findByTestId("publish-close"));

    await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-remove`));
    expect(screen.getByTestId(`my-recipe-${recipe.id}-remove-ask`)).toHaveTextContent(
      "Remove this recipe from MuW? It stays on your phone. Copies that others saved stay on their phones.CancelRemove from MuW",
    );
    await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-remove-no`));
    expect(fetchFn).toHaveBeenCalledTimes(3);

    // No network: it says why, and the recipe is still on MuW.
    await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-remove`));
    await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-remove-yes`));
    expect(await screen.findByTestId(`my-recipe-${recipe.id}-said`)).toHaveTextContent(
      "No connection. Try again when you are online.",
    );
    expect(screen.getByTestId(`my-recipe-${recipe.id}-on-muw`)).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-remove`));
    await fireEvent.press(screen.getByTestId(`my-recipe-${recipe.id}-remove-yes`));
    expect(await screen.findByTestId(`my-recipe-${recipe.id}-said`)).toHaveTextContent(
      "Removed from MuW.",
    );
    expect(calls(fetchFn)[4]).toBe(`DELETE /me/recipe-posts/${KEY}`);
    expect(publishedOf(recipe.id, OWNER)).toBeNull();
    expect(screen.getByTestId(`my-recipe-${recipe.id}-publish`)).toBeOnTheScreen();
  });
});
