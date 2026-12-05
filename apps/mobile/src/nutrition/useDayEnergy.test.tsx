import fixture from "@shaperoute/shared-types/fixtures/activities.json";
import { renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import type { Activity } from "../api/activities";
import { useDaysEnergy } from "./useDayEnergy";

// The energy of many days (TASK-538): worked out again by the minute, not
// at every render, and the pages far back asked for in big ones.

jest.mock("../body/useBody", () => {
  const { NO_BODY } = jest.requireActual("../body/bodyProfile");
  return { useBody: () => NO_BODY };
});

jest.mock("./useNutrition", () => {
  const { NO_EDITS } = jest.requireActual("./energyEdits");
  const nutrition = { settings: { edits: NO_EDITS } };
  return { useNutrition: () => nutrition };
});

jest.mock("./useHealthEnergy", () => {
  const health = { state: "none", days: {} };
  return { useHealthEnergy: () => health };
});

const STAR = fixture.activities[0] as unknown as Activity;
const RUN: Activity = {
  ...STAR,
  id: "run",
  started_at: new Date(2026, 10, 23, 7, 10).toISOString(),
};
const DAYS = ["2026-11-22", "2026-11-23"];
/** 18:00:05 of the second day on the phone. */
const EVENING = new Date(2026, 10, 23, 18, 0, 5);

function door(fields: Partial<ActivitiesDoor> = {}): ActivitiesDoor {
  return {
    status: "ready",
    list: [RUN],
    more: false,
    loadingMore: false,
    problem: null,
    loadMore: jest.fn(),
    ...fields,
  } as unknown as ActivitiesDoor;
}

async function hook(of: ActivitiesDoor) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ActivitiesContext.Provider value={of}>{children}</ActivitiesContext.Provider>
  );
  return renderHook(({ now }: { now: Date }) => useDaysEnergy(DAYS, now), {
    initialProps: { now: EVENING },
    wrapper,
  });
}

test("a new moment of the same minute leaves the days as they were", async () => {
  const { result, rerender } = await hook(door());
  const first = result.current;
  expect(first.map((energy) => energy.day)).toEqual(DAYS);
  expect(first[1].activities.map((energy) => energy.activity.id)).toEqual(["run"]);
  expect(first[0].activities).toEqual([]);

  await rerender({ now: new Date(EVENING.getTime() + 40_000) });
  expect(result.current).toBe(first);

  // The next minute: the rest of the day running has used more.
  await rerender({ now: new Date(EVENING.getTime() + 60_000) });
  expect(result.current).not.toBe(first);
  expect(result.current[1].used?.rest).toBeGreaterThan(first[1].used?.rest ?? 0);
});

test("days older than the pages held are asked for with the biggest page", async () => {
  const loadMore = jest.fn();
  const loadOlder = jest.fn();
  await hook(door({ more: true, loadMore, loadOlder }));
  expect(loadOlder).toHaveBeenCalledTimes(1);
  expect(loadMore).not.toHaveBeenCalled();
});

test("without the bigger page, the next page is asked for", async () => {
  const loadMore = jest.fn();
  await hook(door({ more: true, loadMore }));
  expect(loadMore).toHaveBeenCalledTimes(1);
});
