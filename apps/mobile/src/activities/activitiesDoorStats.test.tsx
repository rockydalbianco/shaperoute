import activities from "@shaperoute/shared-types/fixtures/activities.json";
import request from "@shaperoute/shared-types/fixtures/activity-request.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { renderHook, waitFor } from "@testing-library/react-native";

import type { Account } from "../account/useAccount";
import type { ActivityRequest } from "../api/activities";
import { NOT_CHOSEN } from "../api/drawings";
import { NO_BODY } from "../body/bodyProfile";
import { activeKcal } from "../body/energy";
import { useActivitiesOf } from "./activitiesDoor";
import { keepWaiting, loadOutbox, type Waiting } from "./outbox";
import { MAX_SENT_FIXES } from "./recordedRun";

// The figures of a post (TASK-410 part C): once the API has taken a run,
// the door sends its profile and its calories, counted on this phone.

// The phone's documents folder, in memory.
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
const URL = "http://api";
const signedIn = session as Session;
const OWNER = signedIn.user.id;
const doors = { onList: jest.fn(), onAccount: jest.fn(), onOpened: jest.fn() };

function account(): Account {
  return {
    state: { status: "signedIn", session: signedIn },
    busy: null,
    problem: null,
    signUp: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(),
    deleteAccount: jest.fn(),
    editProfile: jest.fn(),
    changeEmail: jest.fn(),
    changePhone: jest.fn(),
    changeNotifications: jest.fn(),
    clearProblem: jest.fn(),
    sessionEnded: jest.fn(),
  };
}

type Call = { method: string; path: string; body: unknown };

/** A fetch that takes the runs as `status` says, the figures with a yes,
 * and lists the fixture; the calls, in order. */
function api(status = 200) {
  const calls: Call[] = [];
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const path = url.replace(URL, "");
    const method = init?.method ?? "GET";
    calls.push({
      method,
      path,
      body: init?.body ? JSON.parse(String(init.body)) : null,
    });
    if (path.endsWith("/stats")) {
      return Response.json({}, { status: 200 });
    }
    if (method === "PUT") {
      return status === 200
        ? Response.json(activities.activities[0], { status })
        : Response.json(
            { error: { code: "invalid_request", message: "No." } },
            { status },
          );
    }
    return Response.json(activities, { status: 200 });
  });
  return { fetchFn, calls };
}

async function door(fetchFn: jest.Mock) {
  const account_ = account();
  return renderHook(() =>
    useActivitiesOf(URL, account_, doors, { fetchFn, key: null }),
  );
}

const SAVED = activities.activities[0];

beforeEach(() => files.clear());

test("after the run, its figures go to its key", async () => {
  keepWaiting({
    id: "a",
    owner: OWNER,
    request: request as ActivityRequest,
  } as Waiting);
  const { fetchFn, calls } = api();
  await door(fetchFn);
  await waitFor(() =>
    expect(calls.map((c) => `${c.method} ${c.path}`)).toContain(
      "PUT /me/activities/a/stats",
    ),
  );
  const paths = calls.filter((c) => c.method === "PUT").map((c) => c.path);
  expect(paths).toEqual(["/me/activities/a", "/me/activities/a/stats"]);
  // The example has no heights: the calories alone, from the metres and
  // seconds the API counted, with the body of this phone (none set here).
  const sent = calls.find((c) => c.path.endsWith("/stats"))?.body;
  expect(sent).toEqual({
    elevation: null,
    cadence_spm: null,
    kcal: activeKcal(
      {
        activity: "running",
        metres: SAVED.distance_m,
        seconds: SAVED.duration_s,
        climbM: null,
      },
      NO_BODY,
      new Date().getFullYear(),
    ),
  });
});

test("a flight's figures wait for its drawing, which says it is a flight", async () => {
  keepWaiting({
    id: "a",
    owner: OWNER,
    request: request as ActivityRequest,
    drawing: { ...NOT_CHOSEN, activity: "paragliding" },
  } as Waiting);
  const { fetchFn, calls } = api();
  await door(fetchFn);
  const paths = () => calls.filter((c) => c.method === "PUT").map((c) => c.path);
  await waitFor(() => expect(paths()).toContain("/me/activities/a/stats"));
  expect(paths().slice(0, 3)).toEqual([
    "/me/activities/a",
    "/me/activities/a/drawing",
    "/me/activities/a/stats",
  ]);
});

test("a run the API did not take sends no figures", async () => {
  keepWaiting({
    id: "a",
    owner: OWNER,
    request: request as ActivityRequest,
  } as Waiting);
  const { fetchFn, calls } = api(422);
  await door(fetchFn);
  await waitFor(() => expect(calls.some((c) => c.method === "PUT")).toBe(true));
  expect(calls.some((c) => c.path.endsWith("/stats"))).toBe(false);
});

test("a run longer than the API takes goes thinned; the phone keeps it whole", async () => {
  // A ride of 20,001 fixes (TASK-701): one more than the API takes.
  const first = (request as ActivityRequest).track[0];
  const track = Array.from({ length: MAX_SENT_FIXES + 1 }, (_, i) => ({
    ...first,
    point: [first.point[0] + i * 1e-5, first.point[1]] as [number, number],
    time_ms: first.time_ms + i * 1000,
  }));
  keepWaiting({
    id: "a",
    owner: OWNER,
    request: { ...(request as ActivityRequest), track, pauses: [] },
  } as Waiting);
  // The API answers only when the test says so.
  let answer: () => void = () => {};
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  const { fetchFn: plain, calls } = api();
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const response = plain(url, init);
    if (init?.method === "PUT" && !url.endsWith("/stats")) {
      await answered;
    }
    return response;
  });
  await door(fetchFn);
  await waitFor(() => expect(calls.some((c) => c.method === "PUT")).toBe(true));
  const put = calls.find((c) => c.method === "PUT")?.body as ActivityRequest;
  expect(put.track).toHaveLength(MAX_SENT_FIXES);
  expect(put.track[0]).toEqual(track[0]);
  expect(put.track[put.track.length - 1]).toEqual(track[track.length - 1]);
  // Until the API answers, the file on the phone holds the whole ride.
  expect(loadOutbox().find((run) => run.id === "a")?.request.track).toHaveLength(
    MAX_SENT_FIXES + 1,
  );
  answer();
  await waitFor(() => expect(loadOutbox().some((run) => run.id === "a")).toBe(false));
});
