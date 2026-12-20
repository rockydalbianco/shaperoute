/**
 * «Stretching routine» of the Feed's «+» (TASK-466 part EB, ADR-0378, the
 * user's texts of 2026-11-26): «Choose a routine», a line, «Who sees it:
 * Everyone» (changed there), «Post». The post is kept on the phone and goes
 * up with the phone's key, also when there is no network at first.
 */
import routines from "@shaperoute/shared-types/fixtures/stretch-routines.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import answer from "@shaperoute/shared-types/fixtures/my-routine-post.json";
import type { Session, StretchRoutine } from "@shaperoute/shared-types";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type { ReactNode } from "react";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { loadRoutinePosts } from "../api/routinePosts";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { forgetRoutines, mergeRoutines } from "../stretch/routineStore";
import {
  postedRoutine,
  RoutinePostFlow,
  useRoutinePostOutbox,
} from "./RoutinePostFlow";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const OWNER = (session as Session).user.id;
const [DESK, LONG_RUN] = routines.routines as StretchRoutine[];

async function show(fetchFn: jest.Mock, onDone = jest.fn()) {
  await render(
    <FollowsContext.Provider
      value={
        {
          apiUrl: "http://api",
          account: {
            state: { status: "signedIn", session: session as Session },
            sessionEnded: jest.fn(),
          },
          openProfile: jest.fn(),
        } as unknown as FollowsDoor
      }
    >
      <ActivitiesContext.Provider
        value={{ owner: OWNER, total: 0, list: [] } as unknown as ActivitiesDoor}
      >
        <RoutinePostFlow onDone={onDone} fetchFn={fetchFn as unknown as typeof fetch} />
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>,
  );
  await act(async () => {});
  return onDone;
}

/** No network for the routines posted; the routines' list as it is here. */
function offline() {
  return jest.fn(async (url: string) => {
    if (String(url).endsWith("/me/stretch-routines")) {
      return Response.json({ routines: [DESK, LONG_RUN] });
    }
    throw new TypeError("Network request failed");
  });
}

beforeEach(() => {
  files.clear();
  forgetRoutines();
});

test("without routines: the way to make one", async () => {
  await show(jest.fn(async () => Response.json({ routines: [] })));
  expect(screen.getByText("Choose a routine")).toBeOnTheScreen();
  expect(
    screen.getByText("No routines yet: make one in Draw › Stretching."),
  ).toBeOnTheScreen();
});

test("a routine chosen, a line and «Post»: kept with the phone's key, without a network", async () => {
  mergeRoutines(OWNER, [DESK, LONG_RUN]);
  const fetchFn = offline();
  const onDone = await show(fetchFn);
  expect(screen.getAllByTestId("routine-post-routine")).toHaveLength(2);
  await fireEvent.press(screen.getByText(LONG_RUN.name));
  expect(screen.getByTestId("routine-tile")).toBeOnTheScreen();
  expect(screen.getByText("Who sees it: Everyone")).toBeOnTheScreen();
  await fireEvent.changeText(
    screen.getByTestId("routine-post-line"),
    "  Ten minutes after every long run  ",
  );
  await fireEvent.press(screen.getByText("Post"));
  await act(async () => {});
  expect(onDone).toHaveBeenCalled();
  const [kept] = loadRoutinePosts();
  expect(kept.key).toMatch(/^[a-z0-9]{8,40}$/);
  expect(kept.state).toBe("waiting");
  expect(kept.request.description).toBe("Ten minutes after every long run");
  expect(kept.request.visibility).toBe("everyone");
  // The copy: its name and exercises, never its key, place or time.
  expect(kept.request.routine).toEqual({ name: LONG_RUN.name, items: LONG_RUN.items });
  // It tried to go up at once.
  expect(
    fetchFn.mock.calls.some(([url]) => String(url).includes("/me/routine-posts/")),
  ).toBe(true);
});

test("«Who sees it» changes to Followers before «Post»", async () => {
  mergeRoutines(OWNER, [DESK]);
  await show(offline());
  await fireEvent.press(screen.getByText(DESK.name));
  await fireEvent.press(screen.getByTestId("routine-post-who"));
  await fireEvent.press(screen.getByTestId("routine-post-who-followers"));
  expect(screen.getByText("Who sees it: Followers")).toBeOnTheScreen();
  await fireEvent.press(screen.getByText("Post"));
  await act(async () => {});
  expect(loadRoutinePosts()[0].request).toMatchObject({
    visibility: "followers",
    description: null,
  });
});

test("with a network the post goes up and is remembered by its id", async () => {
  mergeRoutines(OWNER, [DESK]);
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    if (String(url).includes("/me/routine-posts/") && init?.method === "PUT") {
      const key = String(url).split("/").at(-1);
      const body = JSON.parse(String(init.body));
      return Response.json({
        key,
        id: "8d1c6e27-3f4a-4b85-a9d2-6e0f3b7c5a14",
        description: body.description,
        visibility: body.visibility,
        published_at: "2026-12-05T18:00:00Z",
        routine: body.routine,
      });
    }
    return Response.json({ routines: [DESK] });
  });
  await show(fetchFn);
  await fireEvent.press(screen.getByText(DESK.name));
  await fireEvent.press(screen.getByText("Post"));
  await act(async () => {});
  expect(loadRoutinePosts()).toMatchObject([
    { state: "sent", id: "8d1c6e27-3f4a-4b85-a9d2-6e0f3b7c5a14" },
  ]);
});

test("the copy a post carries leaves out what is the phone's own", () => {
  expect(postedRoutine(LONG_RUN)).toEqual({
    name: LONG_RUN.name,
    items: LONG_RUN.items,
  });
  expect(Object.keys(postedRoutine(LONG_RUN)).sort()).toEqual(["items", "name"]);
});

test("a routine posted while one goes up goes right after it (TASK-569)", async () => {
  const calls: string[] = [];
  let release: () => void = () => {};
  let reached: () => void = () => {};
  const firstOnItsWay = new Promise<void>((resolve) => {
    reached = resolve;
  });
  let holdOne = true;
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    calls.push(`${init?.method ?? "GET"} ${url}`);
    if (holdOne) {
      holdOne = false;
      reached();
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    }
    return Response.json(answer);
  }) as unknown as typeof fetch;
  const door = {
    apiUrl: "http://api",
    account: {
      state: { status: "signedIn", session: session as Session },
      sessionEnded: jest.fn(),
    },
    openProfile: jest.fn(),
  } as unknown as FollowsDoor;
  const { result } = await renderHook(() => useRoutinePostOutbox(fetchFn), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <FollowsContext.Provider value={door}>{children}</FollowsContext.Provider>
    ),
  });
  await act(async () => {
    result.current.post(postedRoutine(DESK), "First", "everyone");
  });
  await firstOnItsWay;
  await act(async () => {
    result.current.post(postedRoutine(LONG_RUN), "Second", "everyone");
  });
  release();
  await waitFor(() => expect(calls).toHaveLength(2));
  expect(
    calls.every((call) => call.startsWith("PUT http://api/me/routine-posts/")),
  ).toBe(true);
  expect(new Set(calls).size).toBe(2);
  // Both went up: each remembered by the id the API gave it.
  await waitFor(() =>
    expect(loadRoutinePosts().map((one) => typeof one.id)).toEqual([
      "string",
      "string",
    ]),
  );
});
