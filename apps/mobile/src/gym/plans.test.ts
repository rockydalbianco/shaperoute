/**
 * The plans of the gym on the phone and the workout that follows one
 * (TASK-411 C, ADR-0341 points 3–5): kept without a network, the API's
 * list merged with what waits here, «Today» the first plan of the day, and
 * a workout that begins with the plan's first exercise, counts its sets,
 * moves on by itself and says which plan it followed.
 */
import plans from "@shaperoute/shared-types/fixtures/gym-plans.json";
import type { GymPlan } from "@shaperoute/shared-types";

import {
  dropPlan,
  forgetPlans,
  isoDay,
  keepPlan,
  mergePlans,
  plansOf,
  syncPlans,
  todayPlan,
  workoutPlan,
} from "./plans";
import {
  logSet,
  newWorkout,
  nextPlanItem,
  planProgress,
  planTarget,
  sessionRequest,
  finishWorkout,
} from "./workout";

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
const [PUSH, LEGS] = plans.plans as GymPlan[];
const OWNER = 7;
const T0 = Date.UTC(2026, 10, 9, 17);

beforeEach(() => {
  files.clear();
  forgetPlans();
});

test("«Today» is the first plan, in order, of today's day of the week", () => {
  // Monday 9 November 2026.
  const monday = new Date(2026, 10, 9, 9);
  expect(isoDay(monday)).toBe(1);
  expect(isoDay(new Date(2026, 10, 15, 9))).toBe(7);
  expect(todayPlan([PUSH, LEGS], monday)?.name).toBe("Push");
  expect(todayPlan([PUSH, LEGS], new Date(2026, 10, 11, 9))?.name).toBe("Legs");
  expect(todayPlan([PUSH, LEGS], new Date(2026, 10, 10, 9))).toBeNull();
  // Two plans the same day: the first in order.
  const early = { ...LEGS, days: [1], position: 0, key: "aa00000000000000" };
  expect(todayPlan([early, PUSH], monday)?.name).toBe("Legs");
});

test("a plan kept here waits; the API's list merges with it, newest first", () => {
  const kept = keepPlan(OWNER, null, { name: "Pull", days: [2], items: [] }, T0);
  expect(kept.state).toBe("waiting");
  expect(plansOf(OWNER).map((plan) => plan.name)).toEqual(["Pull"]);
  // Another account's plans are not these.
  expect(plansOf(OWNER + 1)).toEqual([]);

  // The API has Push and Legs, not Pull yet: Pull stays, waiting. Pull was
  // the first here, at position 0 as Push: the key orders them.
  mergePlans(OWNER, [PUSH, LEGS]);
  expect(plansOf(OWNER).map((plan) => [plan.name, plan.state])).toEqual([
    ["Pull", "waiting"],
    ["Push", "sent"],
    ["Legs", "sent"],
  ]);

  // Changed here after the API's version: this one stays.
  keepPlan(OWNER, PUSH.key, { name: "Push A", days: [1], items: PUSH.items }, T0);
  mergePlans(OWNER, [PUSH, LEGS]);
  expect(plansOf(OWNER).find((plan) => plan.key === PUSH.key)?.name).toBe("Push A");

  // Dropped here: gone from the list, waiting to tell the API.
  dropPlan(OWNER, LEGS.key);
  expect(plansOf(OWNER).map((plan) => plan.name)).not.toContain("Legs");

  // Kept in the file: read again, the same.
  forgetPlans();
  expect(
    plansOf(OWNER)
      .map((plan) => plan.name)
      .sort(),
  ).toEqual(["Pull", "Push A"]);
});

test("a plan the API no longer has, not changed here, is gone", () => {
  mergePlans(OWNER, [PUSH, LEGS]);
  mergePlans(OWNER, [LEGS]);
  expect(plansOf(OWNER).map((plan) => plan.name)).toEqual(["Legs"]);
});

test("a workout follows its plan: first exercise, values aimed at, sets counted", () => {
  const plan = workoutPlan(PUSH);
  let workout = newWorkout("w1", T0, plan);
  expect(workout.current).toEqual({ exercise: "bench_press", kind: "load" });
  expect(planTarget(workout, workout.current!)).toEqual({ reps: 8, load_kg: 60 });
  expect(planProgress(workout)).toEqual({ done: 0, total: 9 });

  // Four sets of the bench press, then the plan moves on to the dips.
  for (let i = 0; i < 4; i += 1) {
    const next = logSet(workout, { reps: 8, load_kg: 60 }, T0 + (i + 1) * 120_000);
    expect(next).not.toBeNull();
    workout = next!;
  }
  expect(planProgress(workout)).toEqual({ done: 4, total: 9 });
  expect(workout.current).toEqual({ exercise: "dips", kind: "bodyweight" });
  expect(nextPlanItem(workout)?.exercise).toBe("dips");

  // A set of something else counts for no item.
  const other = logSet(
    { ...workout, current: { exercise: "crunch", kind: "bodyweight" } },
    { reps: 20 },
    T0 + 900_000,
  )!;
  expect(planProgress(other)).toEqual({ done: 4, total: 9 });

  const ended = finishWorkout(workout, T0 + 3_600_000);
  expect(sessionRequest(ended)?.plan).toBe(PUSH.key);
  // A free workout says no plan.
  const free = finishWorkout(newWorkout("w2", T0), T0 + 60_000);
  expect(sessionRequest(free)).not.toHaveProperty("plan");
  expect(planProgress(free)).toBeNull();
});

/** A fake API (TASK-569): its list, and the PUTs held until the test lets
 * each one go; what it was asked, in order. */
function fakeApi(start: GymPlan[]) {
  let remote = start;
  const calls: string[] = [];
  let hold = false;
  const waiting: ((release: () => void) => void)[] = [];
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const key = url.split("/").pop() ?? "";
    calls.push(`${method} ${key}`);
    if (method === "GET") {
      return Response.json({ plans: remote });
    }
    if (method === "DELETE") {
      remote = remote.filter((one) => one.key !== key);
      return new Response(null, { status: 204 });
    }
    const body = { key, ...JSON.parse(String(init?.body)) } as GymPlan;
    if (hold) {
      await new Promise<void>((release) => waiting.shift()?.(release));
    }
    remote = [...remote.filter((one) => one.key !== key), body];
    return Response.json(body, { status: 201 });
  });
  return {
    fetchFn: fetchFn as unknown as typeof fetch,
    calls,
    remote: () => remote,
    /** The next PUT waits; resolves with what lets it go once it is asked. */
    holdNext: () => {
      hold = true;
      return new Promise<() => void>((reached) => {
        waiting.push((release) => {
          hold = false;
          reached(release);
        });
      });
    },
  };
}

test("a change made while the one before is on its way is sent after it", async () => {
  const api = fakeApi([]);
  const v1 = keepPlan(OWNER, null, { name: "Pull", days: [2], items: [] }, T0);
  const reached = api.holdNext();
  const round = syncPlans("http://api", "t", OWNER, api.fetchFn);
  const release = await reached;
  // While v1 is on its way: v2, and the sync the editor asks for.
  keepPlan(OWNER, v1.key, { name: "Pull v2", days: [2], items: [] }, T0 + 1000);
  void syncPlans("http://api", "t", OWNER, api.fetchFn);
  release();
  await round;
  expect(api.calls).toEqual([
    "GET gym-plans",
    `PUT ${v1.key}`,
    "GET gym-plans",
    `PUT ${v1.key}`,
  ]);
  expect(plansOf(OWNER).map((plan) => [plan.name, plan.state])).toEqual([
    ["Pull v2", "sent"],
  ]);
  expect(api.remote().map((plan) => plan.name)).toEqual(["Pull v2"]);
});

test("a plan the API refuses says so, and is asked again as it is (TASK-704)", async () => {
  const twice = { name: "Twice", days: [4], items: [] };
  const { key } = keepPlan(OWNER, null, twice, T0);
  const mine = () => plansOf(OWNER)[0];
  const answering = (status: number, body: unknown) =>
    jest.fn(async (_url: string, init?: RequestInit) =>
      init?.method === "PUT"
        ? Response.json(body, { status })
        : Response.json({ plans: [] }),
    );
  const sync = (fetchFn: jest.Mock) =>
    syncPlans("http://api", "t", OWNER, fetchFn as unknown as typeof fetch);
  const error = (code: string) => ({
    error: { code, message: "no", suggested_distance_m: null },
  });

  // No network, or an API in trouble: it only waits.
  await sync(jest.fn().mockRejectedValue(new Error("no network")));
  await sync(answering(503, error("accounts_unavailable")));
  expect(mine()).toMatchObject({ state: "waiting" });
  expect(mine().refused).toBeUndefined();

  await sync(answering(422, error("invalid_request")));
  expect(mine()).toMatchObject({ key, state: "waiting", refused: true });
  // Kept in the file, and never sent with the plan.
  forgetPlans();
  expect(mine().refused).toBe(true);
  const again = answering(422, error("invalid_request"));
  await sync(again);
  const put = again.mock.calls.find((call) => call[1]?.method === "PUT");
  expect(Object.keys(JSON.parse(String(put?.[1]?.body))).sort()).toEqual([
    "days",
    "items",
    "name",
    "position",
    "updated_at",
  ]);

  // Changed, it is to be seen again; taken, it is the account's.
  keepPlan(OWNER, key, { ...twice, refused: true } as typeof twice, T0 + 1000);
  expect(mine().refused).toBeUndefined();
  await sync(answering(200, { ...mine(), owner: undefined, state: undefined }));
  expect(mine()).toMatchObject({ key, state: "sent" });
});

test("refused as the account is full it is not the plan's fault (TASK-704)", async () => {
  const plan = { name: "One more", days: [4], items: [] };
  mergePlans(
    OWNER,
    Array.from({ length: 20 }, (_, i) => ({
      ...plan,
      key: `p${i}`,
      position: i,
      updated_at: "2026-11-01T09:00:00Z",
    })),
  );
  const { key } = keepPlan(OWNER, null, plan, T0);
  const full = jest.fn(async (_url: string, init?: RequestInit) =>
    init?.method === "PUT"
      ? Response.json(
          {
            error: { code: "invalid_request", message: "An account keeps at most 20." },
          },
          { status: 422 },
        )
      : Response.json({ plans: plansOf(OWNER).filter((one) => one.key !== key) }),
  );
  await syncPlans("http://api", "t", OWNER, full as unknown as typeof fetch);
  expect(plansOf(OWNER).find((one) => one.key === key)?.refused).toBe("full");
});

test("a plan dropped here does not come back from an older change of the API", async () => {
  mergePlans(OWNER, [PUSH]);
  dropPlan(OWNER, PUSH.key, Date.UTC(2026, 10, 8, 11));
  // Changed on another phone after this one had it, before the drop.
  const api = fakeApi([
    { ...PUSH, name: "Push, other phone", updated_at: "2026-11-08T10:00:00Z" },
  ]);
  await syncPlans("http://api", "t", OWNER, api.fetchFn);
  expect(api.calls).toEqual(["GET gym-plans", `DELETE ${PUSH.key}`]);
  expect(plansOf(OWNER)).toEqual([]);
  expect(api.remote()).toEqual([]);
});

test("a change of the API made after the drop here still wins", async () => {
  mergePlans(OWNER, [PUSH]);
  dropPlan(OWNER, PUSH.key, Date.UTC(2026, 10, 8, 11));
  const api = fakeApi([
    { ...PUSH, name: "Push, other phone", updated_at: "2026-11-08T12:00:00Z" },
  ]);
  await syncPlans("http://api", "t", OWNER, api.fetchFn);
  expect(api.calls).toEqual(["GET gym-plans"]);
  expect(plansOf(OWNER).map((plan) => [plan.name, plan.state])).toEqual([
    ["Push, other phone", "sent"],
  ]);
});
