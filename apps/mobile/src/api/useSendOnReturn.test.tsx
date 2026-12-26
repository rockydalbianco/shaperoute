/**
 * What waits on the phone goes when the app comes back to the front
 * (TASK-705): a workout at the gym, a swim in a pool, a stretching session
 * and a match indoors used to wait for the app to be started anew.
 */
import type { GymSessionRequest, Session } from "@shaperoute/shared-types";
import manual from "@shaperoute/shared-types/fixtures/gym-session-manual.json";
import matchFixture from "@shaperoute/shared-types/fixtures/match.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { AppState, type AppStateStatus } from "react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { gymToSend, keepGymWaiting } from "../gym/gymOutbox";
import { useGymOutbox } from "../gym/useGymOutbox";
import { indoorMatchOf, indoorMatchRequest } from "../match/indoorMatch";
import { indoorToSend, keepIndoorWaiting } from "../match/indoorOutbox";
import { newMatch, withSetup } from "../match/matchState";
import { useIndoorOutbox } from "../match/useIndoorOutbox";
import { keepPoolWaiting, poolToSend } from "../pool/poolOutbox";
import { poolSwimRequest } from "../pool/poolSwim";
import { usePoolOutbox } from "../pool/usePoolOutbox";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import {
  keepStretchWaiting,
  stretchRequest,
  stretchToSend,
} from "../stretchSport/stretchOutbox";
import { useStretchOutbox } from "../stretchSport/useStretchOutbox";
import { useSendOnReturn } from "./useSendOnReturn";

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
    move(to: { uri: string }): void {
      files.set(to.uri, files.get(this.uri) ?? "");
      files.delete(this.uri);
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const API = "http://api";
const signedIn = session as Session;
const OWNER = signedIn.user.id;

function wrapper({ children }: { children: ReactNode }) {
  return (
    <FollowsContext.Provider
      value={
        {
          apiUrl: API,
          account: {
            state: { status: "signedIn", session: signedIn },
            sessionEnded: () => {},
          },
          openProfile: () => {},
        } as unknown as FollowsDoor
      }
    >
      <ActivitiesContext.Provider
        value={
          {
            signedIn: true,
            owner: OWNER,
            refresh: () => {},
          } as unknown as ActivitiesDoor
        }
      >
        {children}
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>
  );
}

let listeners: ((next: AppStateStatus) => void)[] = [];
/** The app goes to `next`: behind another, or back to the front. */
async function goTo(next: AppStateStatus): Promise<void> {
  await act(async () => listeners.forEach((listener) => listener(next)));
}

beforeEach(() => {
  files.clear();
  setCurrentOwner(OWNER);
  listeners = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    listeners.push(listener as (next: AppStateStatus) => void);
    return {
      remove: () => {
        listeners = listeners.filter((other) => other !== listener);
      },
    } as ReturnType<typeof AppState.addEventListener>;
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

const T0 = Date.UTC(2026, 11, 4, 19, 0);
const MIN = 60_000;

/** `request`, which the example makes: never null. */
function made<T>(request: T | null): T {
  if (request === null) {
    throw new Error("nothing to send");
  }
  return request;
}

const BACK = { started_at: new Date(T0).toISOString(), duration_s: 1800 };

type Queue = {
  name: string;
  keep: () => void;
  left: () => number;
  /** The hook that sends it. */
  outbox: (fetchFn: typeof fetch) => unknown;
  /** Each path the item goes to, in order, and what the API answers. */
  answers: [string, unknown][];
};

const QUEUES: Queue[] = [
  {
    name: "a workout at the gym",
    keep: () =>
      keepGymWaiting({ owner: OWNER, key: "a", request: manual as GymSessionRequest }),
    left: () => gymToSend(OWNER).length,
    outbox: useGymOutbox,
    answers: [
      [
        "/me/gym-sessions/a",
        { ...BACK, id: "x", rests: 0, rest_s: 0, show_exercises: true, sets: [] },
      ],
    ],
  },
  {
    name: "a swim in a pool",
    keep: () =>
      keepPoolWaiting({
        owner: OWNER,
        key: "a",
        request: made(
          poolSwimRequest(
            {
              key: "a",
              poolLengthM: 25,
              startedMs: T0,
              pauses: [],
              endedMs: T0 + 30 * MIN,
            },
            40,
          ),
        ),
      }),
    left: () => poolToSend(OWNER).length,
    outbox: usePoolOutbox,
    answers: [
      [
        "/me/pool-swims/a",
        { ...BACK, id: "x", distance_m: 1000, pool_length_m: 25, lengths: 40 },
      ],
    ],
  },
  {
    name: "a stretching session",
    keep: () =>
      keepStretchWaiting({
        owner: OWNER,
        key: "a",
        request: made(
          stretchRequest({
            routine: "neck",
            minutes: 5,
            startedAt: T0,
            endedAt: T0 + 5 * MIN,
            pauses: [],
            exercises: 4,
          }),
        ),
      }),
    left: () => stretchToSend(OWNER).length,
    outbox: useStretchOutbox,
    answers: [
      [
        "/me/stretch-sessions/a",
        { ...BACK, id: "k", routine: "neck", minutes: 5, exercises: 4 },
      ],
    ],
  },
  {
    name: "a match indoors",
    keep: () => {
      const setup = { format: null, team: null, opponent: null, position: null };
      const match = {
        ...withSetup(newMatch("futsal", T0), setup),
        sport: "futsal" as const,
        halves: [{ fromMs: T0 + MIN, toMs: T0 + 26 * MIN }],
        endedMs: T0 + 30 * MIN,
      };
      const played = { key: "a", match };
      keepIndoorWaiting({
        key: "a",
        run: made(indoorMatchRequest(played, null)),
        match: made(indoorMatchOf(played)),
      });
    },
    left: () => indoorToSend().length,
    outbox: useIndoorOutbox,
    answers: [
      [
        "/me/indoor-matches/a",
        { ...BACK, id: "r1", activity: "futsal", distance_m: 3200 },
      ],
      [
        "/me/matches/a",
        {
          ...matchFixture,
          id: "r1",
          activity: "futsal",
          updated_at: "2026-12-04T20:00:00Z",
        },
      ],
    ],
  },
];

test.each(QUEUES)(
  "$name kept without a network goes on the app's return",
  async ({ keep, left, outbox, answers }) => {
    let online = false;
    const calls: string[] = [];
    const fetchFn = jest.fn(async (url: string) => {
      const path = url.slice(API.length);
      calls.push(path);
      if (!online) {
        throw new TypeError("Network request failed");
      }
      return Response.json(answers.find(([to]) => to === path)?.[1]);
    }) as unknown as typeof fetch;
    keep();
    const { unmount } = await renderHook(() => outbox(fetchFn), { wrapper });
    const [first] = answers[0];
    await waitFor(() => expect(calls).toEqual([first]));
    expect(left()).toBe(1);

    // Behind another app nothing is asked, even with the network back.
    online = true;
    await goTo("background");
    expect(calls).toEqual([first]);
    await goTo("active");
    await waitFor(() => expect(left()).toBe(0));
    const all = [first, ...answers.map(([path]) => path)];
    expect(calls).toEqual(all);

    // Nothing left: the next return asks nothing.
    await goTo("active");
    expect(calls).toEqual(all);
    await unmount();
    expect(listeners).toEqual([]);
  },
);

test.each(QUEUES)(
  "$name goes once when the app comes back twice in a hurry",
  async ({ keep, left, outbox, answers }) => {
    const calls: string[] = [];
    let release: () => void = () => {};
    let held: Promise<void> | null = null;
    const fetchFn = jest.fn(async (url: string) => {
      const path = url.slice(API.length);
      calls.push(path);
      if (held === null) {
        throw new TypeError("Network request failed");
      }
      await held;
      return Response.json(answers.find(([to]) => to === path)?.[1]);
    }) as unknown as typeof fetch;
    keep();
    await renderHook(() => outbox(fetchFn), { wrapper });
    await waitFor(() => expect(calls).toHaveLength(1));
    held = new Promise((resolve) => {
      release = resolve;
    });
    await goTo("active");
    await goTo("inactive");
    await goTo("active");
    // One on its way: the second return starts none beside it.
    expect(calls).toHaveLength(2);
    await act(async () => release());
    await waitFor(() => expect(left()).toBe(0));
    expect(calls).toEqual([answers[0][0], ...answers.map(([path]) => path)]);
  },
);

test.each(QUEUES)(
  "$name waits with the session over",
  async ({ keep, left, outbox }) => {
    const over = { error: { code: "session_expired", message: "Log in again." } };
    const fetchFn = jest.fn(async () => Response.json(over, { status: 401 }));
    keep();
    await renderHook(() => outbox(fetchFn as unknown as typeof fetch), { wrapper });
    await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
    await goTo("active");
    await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(2));
    expect(left()).toBe(1);
  },
);

test("the page of a workout by hand leaves the return to the other", async () => {
  const fetchFn = jest.fn(async () => {
    throw new TypeError("Network request failed");
  });
  QUEUES[0].keep();
  await renderHook(() => useGymOutbox(fetchFn as unknown as typeof fetch, false), {
    wrapper,
  });
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
  await goTo("active");
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("the latest `send` and `waits` are the ones asked", async () => {
  const sends = [jest.fn(), jest.fn()];
  const { rerender } = await renderHook(
    ({ at }: { at: number }) => useSendOnReturn(sends[at], () => at === 1),
    { initialProps: { at: 0 } },
  );
  await goTo("active");
  await rerender({ at: 1 });
  await goTo("active");
  expect(sends.map((send) => send.mock.calls.length)).toEqual([0, 1]);
  expect(listeners).toHaveLength(1);
});
