import type { GymPlan } from "@shaperoute/shared-types";

import { dropPlan, forgetPlans, keepPlanFirst, mergePlans, plansOf } from "./plans";

// A plan kept first (TASK-638, the user's choice of 2026-12-23): position 0,
// the owner's others one place down in their order, in one write; only
// those whose place changes wait for the API again, with the time of their
// last change, so a newer change made on another phone wins. Another
// account's plans, and a plan dropped here, are left as they are.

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

const OWNER = 7;
const OTHER = 8;
const T0 = Date.UTC(2026, 11, 23, 9);
const BEFORE = new Date(T0 - 86_400_000).toISOString();

function remote(key: string, position: number): GymPlan {
  return {
    key,
    name: key,
    days: [1],
    items: [{ exercise: "bench_press", kind: "load", sets: 3 }],
    position,
    updated_at: BEFORE,
  };
}

beforeEach(() => {
  files.clear();
  forgetPlans();
});

it("keeps a new plan first and moves the others down in their order", () => {
  mergePlans(OWNER, [remote("legs", 4), remote("push", 0), remote("pull", 1)]);
  mergePlans(OTHER, [remote("theirs", 0)]);

  const first = keepPlanFirst(
    OWNER,
    { name: "Workout 23 Dec", days: [3], items: [] },
    T0,
  );

  expect(first).toMatchObject({ position: 0, state: "waiting", owner: OWNER });
  expect(plansOf(OWNER).map((one) => [one.key, one.position, one.state])).toEqual([
    [first.key, 0, "waiting"],
    ["push", 1, "waiting"],
    ["pull", 2, "waiting"],
    ["legs", 3, "waiting"],
  ]);
  // Moved, not changed: the time of its last change, as the API has it.
  expect(plansOf(OWNER)[1].updated_at).toBe(BEFORE);
  expect(plansOf(OTHER)).toEqual([
    expect.objectContaining({ key: "theirs", position: 0, state: "sent" }),
  ]);
});

it("leaves a plan whose place does not change as it was", () => {
  mergePlans(OWNER, [remote("push", 1), remote("pull", 2)]);
  keepPlanFirst(OWNER, { name: "New", days: [1], items: [] }, T0);
  expect(plansOf(OWNER).slice(1)).toEqual([
    expect.objectContaining({
      key: "push",
      position: 1,
      state: "sent",
      updated_at: BEFORE,
    }),
    expect.objectContaining({
      key: "pull",
      position: 2,
      state: "sent",
      updated_at: BEFORE,
    }),
  ]);
});

it("does not bring back a plan dropped here", () => {
  mergePlans(OWNER, [remote("push", 0), remote("old", 1)]);
  dropPlan(OWNER, "old", T0 - 1000);
  keepPlanFirst(OWNER, { name: "New", days: [1], items: [] }, T0);
  expect(plansOf(OWNER).map((one) => one.key)).toEqual([expect.any(String), "push"]);
});

it("never wins over a newer change made on another phone", () => {
  mergePlans(OWNER, [remote("push", 0), remote("pull", 1)]);
  keepPlanFirst(OWNER, { name: "New", days: [1], items: [] }, T0);
  // The next sync: «push» was renamed elsewhere after this phone last had it.
  const elsewhere = {
    ...remote("push", 0),
    name: "Push A",
    updated_at: new Date(T0 - 1000).toISOString(),
  };
  mergePlans(OWNER, [elsewhere, remote("pull", 1)]);
  const push = plansOf(OWNER).find((one) => one.key === "push");
  expect(push).toMatchObject({ name: "Push A", state: "sent" });
  // «pull», changed nowhere else, keeps its new place, to go up.
  expect(plansOf(OWNER).find((one) => one.key === "pull")).toMatchObject({
    position: 2,
    state: "waiting",
  });
});

it("writes the plan and the new order at once", () => {
  mergePlans(OWNER, [remote("push", 0)]);
  const { files: kept } = jest.requireMock<{ files: Map<string, string> }>(
    "expo-file-system",
  );
  const before = [...kept.values()].join();
  keepPlanFirst(OWNER, { name: "New", days: [1], items: [] }, T0);
  // One list, in the file and in its copy beside it (keptList.ts).
  const written = [
    ...new Set([...kept.values()].filter((text) => !before.includes(text))),
  ];
  expect(written).toHaveLength(1);
  const plans = JSON.parse(written[0]) as { key: string; position: number }[];
  expect(plans.map((one) => one.position).sort()).toEqual([0, 1]);
});
