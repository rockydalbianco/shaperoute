/**
 * The gym guide with `todayOnly` (TASK-490 part E, ADR-0398): «Today» of
 * the training mode shows the card of today and nothing else, because
 * «Workouts» has the month, the plans and the help. Without it the guide
 * of «Draw» is as it always was.
 */
import calendar from "@shaperoute/shared-types/fixtures/gym-calendar.json";
import plans from "@shaperoute/shared-types/fixtures/gym-plans.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { GymPlan, Session } from "@shaperoute/shared-types";
import { act, render, screen, within } from "@testing-library/react-native";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { answers } from "../account/testing";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { saveUnitsChoice } from "../units/units";
import { GymDrawGuide } from "./GymDrawGuide";
import { forgetPlans } from "./plans";
import { isoDate } from "./program";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
// The plans kept on the phone, in memory (as in GymPlans.test.tsx).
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

const FOLLOWS = {
  apiUrl: "http://api",
  account: {
    state: { status: "signedIn", session: session as Session },
    sessionEnded: () => {},
  },
  openProfile: () => {},
} as unknown as FollowsDoor;

/** The guide, signed in, before the first workout (the steps would show). */
async function shown(todayOnly?: boolean) {
  const fetchFn = jest.fn(
    answers({
      status: 200,
      body: { ...calendar, days: [], count: 0, duration_s: 0, last: null },
    }),
  );
  await render(
    <FollowsContext.Provider value={FOLLOWS}>
      <ActivitiesContext.Provider value={{ total: 0 } as unknown as ActivitiesDoor}>
        <GymDrawGuide
          onStart={jest.fn()}
          todayOnly={todayOnly}
          fetchFn={fetchFn as unknown as typeof fetch}
        />
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>,
  );
  await act(async () => {});
}

test("in «Draw», as always: the start, the month, the help and the steps", async () => {
  await shown();
  expect(screen.getByTestId("run-no-route")).toBeOnTheScreen();
  expect(screen.getByTestId("gym-guide-month")).toBeOnTheScreen();
  expect(screen.getByTestId("gym-guide-intro")).toBeOnTheScreen();
  expect(screen.getByTestId("gym-guide-steps")).toBeOnTheScreen();
});

test("with `todayOnly`, only the card of today: no month, no plans, no help", async () => {
  await shown(true);
  expect(screen.getByTestId("run-no-route")).toBeOnTheScreen();
  expect(screen.queryByTestId("gym-guide-month")).toBeNull();
  expect(screen.queryByTestId("gym-guide-plans")).toBeNull();
  expect(screen.queryByTestId("gym-guide-new-plan")).toBeNull();
  expect(screen.queryByTestId("gym-guide-intro")).toBeNull();
  expect(screen.queryByTestId("gym-guide-steps")).toBeNull();
});

test("a run day in miles: the card of today writes the run in mi (TASK-560 A)", async () => {
  const [, , , LIFT_AND_RUN] = plans.plans as GymPlan[];
  const now = new Date();
  const lastWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
  // The same easy run every day, its second week: 5.5 km, 3.4 mi.
  const { adapt: _adapt, ...program } = LIFT_AND_RUN.program!;
  const runs: GymPlan = {
    ...LIFT_AND_RUN,
    days: [1, 2, 3, 4, 5, 6, 7],
    program: {
      ...program,
      starts_on: isoDate(lastWeek),
      sessions: [1, 2, 3, 4, 5, 6, 7].map((day) => ({ ...program.sessions[1], day })),
    },
  };
  const fetchFn = jest.fn(async (url: string) =>
    String(url).includes("/me/gym-calendar")
      ? Response.json({ ...calendar, days: [], count: 0, duration_s: 0, last: null })
      : Response.json({ plans: [runs] }),
  );
  try {
    await act(async () => saveUnitsChoice("mi"));
    await render(
      <FollowsContext.Provider value={FOLLOWS}>
        <ActivitiesContext.Provider
          value={{ owner: 7, total: 0 } as unknown as ActivitiesDoor}
        >
          <GymDrawGuide
            onStart={jest.fn()}
            fetchFn={fetchFn as unknown as typeof fetch}
          />
        </ActivitiesContext.Provider>
      </FollowsContext.Provider>,
    );
    await act(async () => {});
    const today = screen.getByTestId("gym-guide-today");
    expect(
      within(today).getByRole("header", { name: "Easy run · 3.4 mi" }),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("gym-guide-go-run")).toHaveTextContent(
      "Go to the run · 3.4 mi",
    );
    // The pace in min/mi (TASK-560 B): 6:35 a km is 10:36 a mile.
    expect(screen.getByTestId("gym-guide-pace")).toHaveTextContent("10:36 /mi");
    // Back to kilometres: the card follows at once.
    await act(async () => saveUnitsChoice("km"));
    expect(
      within(screen.getByTestId("gym-guide-today")).getByRole("header", {
        name: "Easy run · 5.5 km",
      }),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("gym-guide-pace")).toHaveTextContent("6:35 /km");
  } finally {
    await act(async () => saveUnitsChoice("phone"));
    forgetPlans();
  }
});
