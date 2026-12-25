/**
 * The plans on the screen (TASK-411 C, ADR-0341, the user's «Schede +
 * giorni»): «Plans» in Draw lists them and writes a new one, which goes to
 * the API; «Today: {plan}» with «Start without the plan»; the workout that
 * follows a plan says how many of its sets are done and types its values;
 * the calendar writes the plan of a workout and marks the days skipped.
 */
import calendar from "@shaperoute/shared-types/fixtures/gym-calendar.json";
import plans from "@shaperoute/shared-types/fixtures/gym-plans.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { GymPlan, Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { DrawingsContext, type DrawingsDoor } from "../social/drawingsDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { GymCalendarSheet } from "./GymCalendar";
import { GymDrawGuide } from "./GymDrawGuide";
import { GymPlansSheet } from "./GymPlans";
import {
  forgetPlans,
  keepPlan,
  mergePlans,
  planForToday,
  plansOf,
  workoutPlan,
} from "./plans";
import { isoDate } from "./program";
import { withRaceWeek } from "./raceWeek";
import { forgetPaceAsked } from "./runPace";
import { loadSport } from "../settings/sport";
import { useDrawDistance } from "../units/useDrawDistance";
import { Alert, Text } from "react-native";
import { forgetHeldWorkout } from "./useWorkout";
import { logSet, newWorkout, planStep } from "./workout";
import { WorkoutScreen } from "./WorkoutScreen";
import { loadWorkout } from "./workoutStore";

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
const OWNER = 7;
const [PUSH, , MUSCLE, LIFT_AND_RUN] = plans.plans as GymPlan[];
// Every day of the week: «Today» whatever day the test runs.
const EVERY_DAY: GymPlan = { ...PUSH, days: [1, 2, 3, 4, 5, 6, 7] };

/** The API: its plans, the calendar, and what was sent to it. */
function api(remote: GymPlan[]) {
  return jest.fn(async (url: string, init?: RequestInit) => {
    const path = String(url);
    if (path.includes("/me/gym-calendar")) {
      return Response.json(calendar);
    }
    if (init?.method === "PUT") {
      const key = path.split("/").at(-1);
      return Response.json({ ...JSON.parse(String(init.body)), key }, { status: 201 });
    }
    return Response.json({ plans: remote });
  });
}

async function shown(children: React.ReactNode, list: unknown[] = []) {
  const result = await render(
    <FollowsContext.Provider
      value={
        {
          apiUrl: "http://api",
          account: {
            state: { status: "signedIn", session: session as Session },
            sessionEnded: () => {},
          },
          openProfile: () => {},
        } as unknown as FollowsDoor
      }
    >
      <ActivitiesContext.Provider
        value={{ owner: OWNER, total: 3, list } as unknown as ActivitiesDoor}
      >
        <DrawingsContext.Provider
          value={{ open: jest.fn() } as unknown as DrawingsDoor}
        >
          {children}
        </DrawingsContext.Provider>
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>,
  );
  await act(async () => {});
  return result;
}

beforeEach(() => {
  files.clear();
  forgetPaceAsked();
  forgetPlans();
  forgetHeldWorkout();
});

test("in Draw: «Today» with today's plan; «Start without the plan» starts a free one", async () => {
  const fetchFn = api([EVERY_DAY]);
  await shown(<GymDrawGuide fetchFn={fetchFn as unknown as typeof fetch} />);
  const today = screen.getByTestId("gym-guide-today");
  expect(within(today).getByRole("header", { name: "Push" })).toBeOnTheScreen();
  expect(within(today).getByText("Bench press 4×8")).toBeOnTheScreen();
  expect(within(today).getByRole("button", { name: "Start “Push”" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("gym-guide-free"));
  const started = loadWorkout();
  expect(started).not.toBeNull();
  expect(started?.plan ?? null).toBeNull();
  expect(started?.current).toBeNull();
});

/** The door of «New plan» (TASK-461 A2): the gym chosen at first
 * (TASK-506 B); running too. */
async function gymAndRun() {
  expect(screen.getByText("NEW PLAN")).toBeOnTheScreen();
  expect(screen.getByTestId("door-gym")).toBeChecked();
  expect(screen.getByTestId("door-run")).not.toBeChecked();
  // None is not a plan; one is.
  await fireEvent.press(screen.getByTestId("door-gym"));
  expect(screen.getByTestId("wizard-next")).toBeDisabled();
  await fireEvent.press(screen.getByTestId("door-gym"));
  expect(screen.getByText("Next · 1 chosen")).toBeOnTheScreen();
  expect(screen.getByTestId("wizard-next")).toBeEnabled();
  await fireEvent.press(screen.getByTestId("door-run"));
  expect(screen.getByText("Next · 2 chosen")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("wizard-next"));
  // Running first with a distance: «Just keep fit» as before (TASK-461 B).
  expect(screen.getByTestId("target-keep-fit")).toBeChecked();
  await fireEvent.press(screen.getByTestId("wizard-next"));
}

test("«New plan» is the guide: goal, days, the plan ready, the weeks, the name", async () => {
  const fetchFn = api([]);
  await shown(<GymDrawGuide fetchFn={fetchFn as unknown as typeof fetch} />);
  expect(screen.queryByTestId("gym-guide-today")).toBeNull();
  // Without plans no tile: «New plan» opens the guide straight away.
  expect(screen.queryByTestId("gym-guide-plans")).toBeNull();
  await fireEvent.press(screen.getByTestId("gym-guide-new-plan"));
  await act(async () => {});
  await gymAndRun();

  // 1. The goal, «More muscle» chosen already; more strength instead.
  expect(screen.getByText("STEP 2 OF 7")).toBeOnTheScreen();
  expect(screen.getByTestId("wizard-goal-muscle")).toBeChecked();
  expect(screen.getByText("5 × 5 · rest 3 min")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("wizard-goal-strength"));
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // 2. Three days with a day of rest between; two instead, and one run.
  expect(screen.getByTestId("wizard-day-3")).toBeChecked();
  await fireEvent.press(screen.getByTestId("wizard-count-gym-2"));
  await fireEvent.press(screen.getByTestId("wizard-runs-1"));
  expect(screen.getByTestId("wizard-day-4")).toBeChecked();
  expect(
    within(screen.getByTestId("wizard-day-2")).getByTestId("sport-icon-running", {
      includeHiddenElements: true,
    }),
  ).toBeTruthy();
  expect(screen.getByText("Full body A")).toBeOnTheScreen();
  expect(screen.getByText("Full body B")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("wizard-next"));
  // How one runs: as proposed.
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // 3. The plan ready: one set more of the squat, and its kg.
  expect(screen.getByTestId("session-item-0")).toHaveTextContent(/Squat.*5 × 5/);
  await fireEvent.press(screen.getByTestId("session-item-0"));
  await fireEvent.press(screen.getByTestId("session-sets-more-0"));
  await fireEvent.changeText(screen.getByTestId("set-load_kg"), "80");
  expect(screen.getByTestId("session-item-0")).toHaveTextContent(/6 × 5/);
  await fireEvent.press(screen.getByTestId("wizard-tab-2"));
  expect(screen.getByTestId("session-item-0")).toHaveTextContent(/Leg press/);
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // 4. More load each week, four weeks; six instead.
  expect(screen.getByTestId("wizard-mode-load")).toBeChecked();
  expect(screen.getByTestId("wizard-week-4")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("wizard-weeks-6"));
  expect(screen.getByTestId("wizard-week-6")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // 5. The name written by the guide; saved.
  expect(screen.getByTestId("plan-name").props.value).toBe("More strength · 3 days");
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await act(async () => {});

  expect(screen.getByTestId("gym-plan-program")).toHaveTextContent(
    /More strength · 3 days/,
  );
  const [kept] = plansOf(OWNER);
  expect(kept).toMatchObject({
    name: "More strength · 3 days",
    days: [1, 2, 4],
    items: [],
    program: { goal: "strength", weeks: 6, mode: "load", step_kg: 2.5, rest_s: 180 },
  });
  expect(kept.program?.sessions[0].items[0]).toEqual({
    exercise: "back_squat",
    kind: "load",
    sets: 6,
    reps: 5,
    load_kg: 80,
  });
  const sent = fetchFn.mock.calls.find(([, init]) => init?.method === "PUT");
  expect(String(sent?.[0])).toBe(`http://api/me/gym-plans/${kept.key}`);
  expect(JSON.parse(String(sent?.[1]?.body))).toMatchObject({
    name: "More strength · 3 days",
    program: { mode: "load", weeks: 6 },
  });
  expect(plansOf(OWNER)[0].state).toBe("sent");
});

test("a plan of the gym alone: one sport is enough (TASK-506 B)", async () => {
  const fetchFn = api([]);
  await shown(<GymDrawGuide fetchFn={fetchFn as unknown as typeof fetch} />);
  await fireEvent.press(screen.getByTestId("gym-guide-new-plan"));
  await act(async () => {});
  expect(screen.getByTestId("door-gym")).toBeChecked();
  expect(screen.getByText("Next · 1 chosen")).toBeOnTheScreen();
  // «Continue» to the end makes a good plan, as with two sports.
  for (
    let step = 0;
    step < 10 && screen.queryByTestId("gym-plan-program") === null;
    step++
  ) {
    await fireEvent.press(screen.getByTestId("wizard-next"));
    await act(async () => {});
  }
  const [kept] = plansOf(OWNER);
  expect(kept.days).toEqual([1, 3, 5]);
  expect(
    kept.program?.sessions.every(
      (one) => one.run === undefined && one.outing === undefined,
    ),
  ).toBe(true);
  expect(kept.program?.sessions.every((one) => one.items.length > 0)).toBe(true);
  expect(kept.program).toMatchObject({ goal: "muscle", mode: "load", weeks: 4 });
});

test("a bodyweight plan with running: no kg, A and B, more reps and seconds (TASK-461 A2)", async () => {
  const fetchFn = api([]);
  await shown(<GymDrawGuide fetchFn={fetchFn as unknown as typeof fetch} />);
  await fireEvent.press(screen.getByTestId("gym-guide-new-plan"));
  await act(async () => {});
  // The door: bodyweight and running instead of the gym, running to keep fit.
  expect(screen.getByTestId("door-mountain")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("door-gym"));
  await fireEvent.press(screen.getByTestId("door-body"));
  await fireEvent.press(screen.getByTestId("door-run"));
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // 1. The goals without weights, and what one has: a bar.
  expect(
    screen.getByText("Without weights you grow with reps and seconds."),
  ).toBeOnTheScreen();
  expect(screen.getByText("4 × 12 · rest 60 s")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("wizard-goal-tone"));
  expect(screen.getByTestId("wizard-equipment-none")).toBeChecked();
  await fireEvent.press(screen.getByTestId("wizard-equipment-bar"));
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // 2. Days for each sport: A, run, B, A, run.
  expect(screen.getByText("How many days for each sport?")).toBeOnTheScreen();
  expect(screen.getByTestId("wizard-count-body-3")).toBeChecked();
  expect(screen.getByTestId("wizard-runs-2")).toBeChecked();
  expect(screen.getByTestId("wizard-day-1")).toHaveTextContent("A");
  expect(screen.getByTestId("wizard-day-3")).toHaveTextContent("B");
  expect(screen.getByTestId("wizard-day-5")).toHaveTextContent("A");
  expect(
    within(screen.getByTestId("wizard-day-6")).getByTestId("sport-icon-running", {
      includeHiddenElements: true,
    }),
  ).toBeTruthy();
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // 3. The plan: the squat 3 × 15, pull-ups with the bar, no kg to write.
  expect(screen.getByTestId("session-item-0")).toHaveTextContent(
    /Bodyweight squat.*3 × 15/,
  );
  expect(screen.getByTestId("session-item-2")).toHaveTextContent(/Pull-up/);
  expect(screen.getByText("A pull-up bar")).toBeOnTheScreen();
  expect(screen.queryByText("Write the weight at the first workout")).toBeNull();
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // 4. More each week: 15 · 40 s, 16 · 45 s, 17 · 50 s, then lighter.
  expect(screen.getByTestId("wizard-mode-reps")).toBeChecked();
  expect(screen.queryByTestId("wizard-mode-load")).toBeNull();
  expect(screen.getByTestId("wizard-week-2")).toHaveTextContent(/16 · 45 s/);
  expect(screen.getByTestId("wizard-week-4")).toHaveTextContent(/Lighter/);
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await act(async () => {});

  const [kept] = plansOf(OWNER);
  expect(kept).toMatchObject({
    name: "Tone up and lose weight · 5 days",
    days: [1, 2, 3, 5, 6],
    program: { goal: "tone", mode: "reps", weeks: 4, rest_s: 30 },
  });
  expect(kept.program?.sessions.map((one) => one.name)).toEqual([
    "Bodyweight · A",
    "Easy run",
    "Bodyweight · B",
    "Bodyweight · A",
    "Long run",
  ]);
  expect(
    kept.program?.sessions.flatMap((one) => one.items).some((item) => item.load_kg),
  ).toBe(false);
});

test("toward 60 km by bike with bodyweight: the target, today, when, the ladder (TASK-461 B)", async () => {
  const fetchFn = api([]);
  await shown(<GymDrawGuide fetchFn={fetchFn as unknown as typeof fetch} />);
  await fireEvent.press(screen.getByTestId("gym-guide-new-plan"));
  await act(async () => {});
  // The door: bodyweight and the bike instead of the gym.
  await fireEvent.press(screen.getByTestId("door-gym"));
  await fireEvent.press(screen.getByTestId("door-body"));
  await fireEvent.press(screen.getByTestId("door-bike"));
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // 1. Where to: 60 km chosen already.
  expect(screen.getByText("Where do you want to get to?")).toBeOnTheScreen();
  expect(screen.getByTestId("target-chip-60000")).toBeChecked();
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // 2. Where one is today: from zero (no rides), then 30 km.
  expect(screen.getByTestId("target-zero")).toBeChecked();
  for (let i = 0; i < 20; i += 1) {
    await fireEvent.press(screen.getByTestId("target-level-more"));
  }
  expect(screen.getByTestId("target-level-value")).toHaveTextContent("30 km");
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // 3. The bodyweight goal, then the days: bodyweight Mon, Wed, Fri; the
  // bike Tue and Sat.
  await fireEvent.press(screen.getByTestId("wizard-next"));
  expect(screen.getByTestId("wizard-count-bike-2")).toBeChecked();
  expect(
    within(screen.getByTestId("wizard-day-2")).getByTestId("sport-icon-cycling", {
      includeHiddenElements: true,
    }),
  ).toBeTruthy();
  expect(
    within(screen.getByTestId("wizard-day-6")).getByTestId("sport-icon-cycling", {
      includeHiddenElements: true,
    }),
  ).toBeTruthy();
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // 4. When I'm ready: the plan counts its weeks.
  expect(screen.getByTestId("target-when-ready")).toBeChecked();
  expect(
    screen.getByText("The plan counts the weeks by itself: 11 weeks"),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // 5. The plan: toward 60 km, the ride's tab with its editor.
  expect(screen.getByTestId("target-ladder")).toHaveTextContent(/Toward 60 km/);
  await fireEvent.press(screen.getByTestId("wizard-tab-1"));
  // Two days of bike: an easy ride, half the long one; the long ride.
  expect(screen.getByTestId("outing-value")).toHaveTextContent("15 km");
  await fireEvent.press(screen.getByTestId("outing-more"));
  expect(screen.getByTestId("outing-value")).toHaveTextContent("16 km");
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // 6. Its name, the reminder, saved.
  expect(screen.getByTestId("plan-name").props.value).toBe("Toward 60 km");
  // «Remind me at 8» is on at first for a new plan.
  expect(screen.getByTestId("wizard-remind")).toBeChecked();
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await act(async () => {});
  const [kept] = plansOf(OWNER);
  expect(kept.program).toMatchObject({
    weeks: 11,
    target: { sport: "bike", distance_m: 60_000 },
  });
  expect(kept.program?.sessions.map((one) => one.outing?.kind ?? one.name)).toEqual([
    "Bodyweight · A",
    "easy",
    "Bodyweight · B",
    "Bodyweight · A",
    "long",
  ]);
  expect(kept.program?.sessions[1].name).toBe("Easy ride · 16 km");
  // «My plans»: the two days of the bike have its sign, the bodyweight days
  // A, B, A as the guide; no «@» (TASK-510).
  const program = screen.getByTestId("gym-plan-program");
  expect(program).toHaveTextContent(/MATWBTFAS/);
  expect(
    within(program).getAllByTestId("sport-icon-cycling", {
      includeHiddenElements: true,
    }),
  ).toHaveLength(2);
  expect(program).not.toHaveTextContent(/@/);
});

test("a week written by hand, and a plan of before opened in the guide", async () => {
  mergePlans(OWNER, [MUSCLE, PUSH]);
  const fetchFn = api([MUSCLE, PUSH]);
  await shown(
    <GymPlansSheet
      visible
      onClose={jest.fn()}
      fetchFn={fetchFn as unknown as typeof fetch}
    />,
  );
  // «Weeks» opens on the weeks; the fourth is written by hand already.
  await fireEvent.press(screen.getByTestId("gym-plan-weeks"));
  expect(screen.getByText("STEP 4 OF 5")).toBeOnTheScreen();
  expect(screen.getByTestId("wizard-week-4")).toHaveTextContent(/By hand/);
  // The second week: one set less of the bench press.
  await fireEvent.press(screen.getByTestId("wizard-week-2"));
  expect(screen.getByText("Week 2")).toBeOnTheScreen();
  expect(screen.getByTestId("session-item-0")).toHaveTextContent(/Bench press.*4 × 10/);
  await fireEvent.press(screen.getByTestId("session-item-0"));
  await fireEvent.press(screen.getByTestId("session-sets-less-0"));
  await fireEvent.press(screen.getByTestId("wizard-next"));
  expect(screen.getByTestId("wizard-week-2")).toHaveTextContent(/By hand/);
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await act(async () => {});
  const kept = plansOf(OWNER).find((one) => one.key === MUSCLE.key)!;
  const second = kept.program?.custom.find((week) => week.week === 2);
  expect(second?.sessions[0].items[0]).toMatchObject({
    exercise: "bench_press",
    sets: 3,
    load_kg: 62.5,
  });

  // The first week is the plan itself, never a week written by hand.
  await fireEvent.press(screen.getByTestId("gym-plan-weeks"));
  await fireEvent.press(screen.getByTestId("wizard-week-1"));
  await fireEvent.press(screen.getByTestId("session-item-0"));
  await fireEvent.press(screen.getByTestId("session-sets-more-0"));
  await fireEvent.press(screen.getByTestId("wizard-next"));
  expect(screen.getByTestId("wizard-week-1")).not.toHaveTextContent(/By hand/);
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await act(async () => {});
  const again = plansOf(OWNER).find((one) => one.key === MUSCLE.key)!;
  expect(again.program?.custom.map((week) => week.week)).toEqual([2, 4]);
  expect(again.program?.sessions[0].items[0].sets).toBe(5);

  // A plan made before the guide: a row, opened on its workouts.
  await fireEvent.press(screen.getByTestId("gym-plan-row"));
  expect(screen.getByText("STEP 3 OF 5")).toBeOnTheScreen();
  expect(screen.getByTestId("wizard-tab-1")).toHaveTextContent("B · Thu");
  expect(screen.getByTestId("session-item-0")).toHaveTextContent(/Bench press/);
});

test("in Draw: today's workout of a plan with weeks, and the week it is in", async () => {
  const now = new Date();
  const lastWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
  const program = MUSCLE.program!;
  const everyDay: GymPlan = {
    ...MUSCLE,
    days: [1, 2, 3, 4, 5, 6, 7],
    program: {
      ...program,
      starts_on: isoDate(lastWeek),
      custom: [],
      sessions: [1, 2, 3, 4, 5, 6, 7].map((day) => ({ ...program.sessions[0], day })),
    },
  };
  await shown(<GymDrawGuide fetchFn={api([everyDay]) as unknown as typeof fetch} />);
  const today = screen.getByTestId("gym-guide-today");
  expect(
    within(today).getByRole("header", { name: "Chest, shoulders, triceps" }),
  ).toBeOnTheScreen();
  expect(within(today).getByText("Muscle · 3 days")).toBeOnTheScreen();
  expect(screen.getByTestId("gym-guide-week")).toHaveTextContent("Week 2 of 4");
  // The second week: a step heavier.
  expect(within(today).getByText("Bench press 4×10")).toBeOnTheScreen();
  expect(planForToday()?.items[0].load_kg).toBe(62.5);
  expect(planForToday()?.restS).toBe(90);
  expect(newWorkout("w", Date.now(), planForToday()).restChoices).toMatchObject({
    bench_press: 90,
  });
});

test("a workout of a plan says how many of its sets are done, with its values typed", async () => {
  mergePlans(OWNER, [PUSH]);
  const workout = newWorkout("w1", Date.now(), workoutPlan(PUSH));
  await shown(<WorkoutScreen workout={workout} nowMs={Date.now()} />);
  expect(screen.getByTestId("plan-progress")).toHaveTextContent(
    "Push · Plan: 0/9 sets",
  );
  expect(screen.getByText("Bench press")).toBeOnTheScreen();
  expect(screen.getByTestId("set-reps")).toHaveDisplayValue("8");
  expect(screen.getByTestId("set-load_kg")).toHaveDisplayValue("60");
});

test("the calendar writes a workout's plan and marks a day skipped", async () => {
  const fetchFn = api([]);
  await shown(
    <GymCalendarSheet
      visible
      onClose={jest.fn()}
      fetchFn={fetchFn as unknown as typeof fetch}
      month="2026-11"
    />,
  );
  expect(screen.getByTestId("calendar-skipped-4")).toBeOnTheScreen();
  expect(screen.getByTestId("calendar-day-4")).toHaveProp(
    "accessibilityLabel",
    "4 Nov 2026, Planned",
  );
  await fireEvent.press(screen.getByTestId("calendar-day-4"));
  expect(screen.getByTestId("calendar-skipped")).toHaveTextContent("Planned · Legs");
  await fireEvent.press(screen.getByTestId("calendar-day-5"));
  expect(screen.getByTestId("calendar-workout")).toHaveTextContent(/ · Push›$/);
});

test("a plan's exercise says which of its sets is next, and the next exercise", () => {
  let workout = newWorkout("w1", 0, workoutPlan(PUSH));
  expect(planStep(workout)).toMatchObject({
    set: 1,
    sets: 4,
    then: { exercise: "dips" },
  });
  workout = logSet(workout, { reps: 8, load_kg: 60 }, 60_000)!;
  expect(planStep(workout)).toMatchObject({ set: 2, sets: 4 });
  // Not of the plan: no step.
  expect(
    planStep({ ...workout, current: { exercise: "crunch", kind: "bodyweight" } }),
  ).toBeNull();
});

test("during a plan's workout: the bar, «Set 1 of 4» with its dots, «Then: …»", async () => {
  const workout = newWorkout("w1", Date.now(), workoutPlan(PUSH));
  await shown(<WorkoutScreen workout={workout} nowMs={Date.now()} />);
  expect(screen.getByTestId("plan-step")).toHaveTextContent("Set 1 of 4");
  expect(screen.getByTestId("plan-then")).toHaveTextContent("Then: Dips 3×10");
  expect(screen.getByTestId("log-set")).toHaveTextContent("✓ Log set");
});

test("in Draw without a plan: «Start workout», «New plan» and the plans' tile", async () => {
  const fetchFn = api([]);
  await shown(
    <GymDrawGuide
      onStart={jest.fn()}
      startLabel="Start workout"
      hint="No route in the gym: MuW times your workout."
      fetchFn={fetchFn as unknown as typeof fetch}
    />,
  );
  expect(screen.getByRole("button", { name: "Start workout" })).toBeOnTheScreen();
  expect(screen.getByTestId("gym-guide-new-plan")).toHaveTextContent("New plan");
  expect(screen.queryByTestId("gym-guide-plans")).toBeNull();
  await screen.unmount();

  mergePlans(OWNER, [
    PUSH,
    { ...PUSH, key: "pl00000000000009", name: "Pull", days: [] },
  ]);
  await shown(<GymDrawGuide fetchFn={api([PUSH]) as unknown as typeof fetch} />);
  expect(screen.getByTestId("gym-guide-plans")).toHaveTextContent(
    /Plans(2 plans|1 plan)/,
  );
});

test("run days in the guide: «And running?», the week, the run's editor (TASK-433 C)", async () => {
  const fetchFn = api([]);
  await shown(<GymDrawGuide fetchFn={fetchFn as unknown as typeof fetch} />);
  await fireEvent.press(screen.getByTestId("gym-guide-new-plan"));
  await act(async () => {});
  await gymAndRun();
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // Two runs at first, on Tuesday and Saturday.
  expect(screen.getByTestId("wizard-runs-2")).toBeChecked();
  expect(
    within(screen.getByTestId("wizard-day-2")).getByTestId("sport-icon-running", {
      includeHiddenElements: true,
    }),
  ).toBeTruthy();
  expect(
    within(screen.getByTestId("wizard-day-6")).getByTestId("sport-icon-running", {
      includeHiddenElements: true,
    }),
  ).toBeTruthy();
  expect(screen.getByText("Easy run · 5 km")).toBeOnTheScreen();
  expect(screen.getByText("Long run · 8 km")).toBeOnTheScreen();
  // Saturday touched: rest; Sunday touched: the gym.
  await fireEvent.press(screen.getByTestId("wizard-day-6"));
  expect(
    within(screen.getByTestId("wizard-day-6")).queryByTestId("sport-icon-running", {
      includeHiddenElements: true,
    }),
  ).toBeNull();
  await fireEvent.press(screen.getByTestId("wizard-day-7"));
  expect(screen.getByTestId("wizard-day-7")).toBeChecked();
  await fireEvent.press(screen.getByTestId("wizard-day-7"));
  await fireEvent.press(screen.getByTestId("wizard-day-7"));
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // With a run, «How do you run today?» (TASK-452): 5:30/km and 12 km at
  // first; 5:25 and 14 km.
  expect(screen.getByText("STEP 4 OF 7")).toBeOnTheScreen();
  expect(screen.getByTestId("runner-pace")).toHaveTextContent("5:30");
  await fireEvent.press(screen.getByTestId("runner-pace-less"));
  await fireEvent.press(screen.getByTestId("runner-long-more"));
  await fireEvent.press(screen.getByTestId("runner-long-more"));
  expect(screen.getByTestId("runner-long")).toHaveTextContent("14");
  await fireEvent.press(screen.getByTestId("wizard-next"));
  // «Your paces»: the easy run half of the long run, at 6:30/km.
  expect(screen.getByText("Your paces")).toBeOnTheScreen();
  expect(screen.getByTestId("runner-pace-easy")).toHaveTextContent("6:30");
  await fireEvent.press(screen.getByTestId("wizard-next"));

  // The run's tab: half a km more, then the plan saved.
  expect(screen.getByTestId("wizard-tab-1")).toHaveTextContent("Run · Tue");
  await fireEvent.press(screen.getByTestId("wizard-tab-1"));
  expect(screen.getByTestId("run-day-editor")).toBeOnTheScreen();
  expect(screen.getByTestId("run-value")).toHaveTextContent("7");
  expect(screen.getByTestId("run-pace")).toHaveTextContent("at 6:30/km");
  await fireEvent.press(screen.getByTestId("run-more"));
  expect(screen.getByTestId("run-value")).toHaveTextContent("7.5");
  expect(screen.getByTestId("run-growth")).toHaveTextContent(
    "7.5 km · 8.5 km · 9 km; week 4: 6 km to recover",
  );
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await act(async () => {});

  const [kept] = plansOf(OWNER);
  expect(kept.days).toEqual([1, 2, 3, 5]);
  expect(kept.program?.sessions[1]).toEqual({
    day: 2,
    name: "Easy run",
    items: [],
    run: { kind: "easy", distance_m: 7500 },
  });
  expect(kept.program?.runner).toEqual({ pace_10k_s: 325, long_m: 14000 });
  expect(
    within(screen.getByTestId("gym-plan-program")).getAllByTestId(
      "sport-icon-running",
      { includeHiddenElements: true },
    ).length,
  ).toBeGreaterThan(0);
});

test("in Draw on a run day: the run of the week, and «Go to the run» turns to Run", async () => {
  const now = new Date();
  const lastWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
  // Without the example's answers (TASK-488): the same run every day.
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
  function Field() {
    const distance = useDrawDistance("running");
    return <Text testID="draw-metres">{String(distance.metres)}</Text>;
  }
  await shown(
    <>
      <GymDrawGuide fetchFn={api([runs]) as unknown as typeof fetch} />
      <Field />
    </>,
  );
  const today = screen.getByTestId("gym-guide-today");
  expect(
    within(today).getByRole("header", { name: "Easy run · 5.5 km" }),
  ).toBeOnTheScreen();
  expect(within(today).getByText("Easy, at a pace you can talk at.")).toBeOnTheScreen();
  // Made for its runner (TASK-452): the pace and the time of the run.
  expect(screen.getByTestId("gym-guide-pace")).toHaveTextContent("6:35 /km");
  expect(screen.getByTestId("gym-guide-time")).toHaveTextContent("≈ 36 min");
  // A run day is no workout of the gym.
  expect(planForToday()).toBeNull();
  await fireEvent.press(screen.getByTestId("gym-guide-go-run"));
  expect(loadSport()).toBe("run");
  expect(screen.getByTestId("draw-metres")).toHaveTextContent("5500");
});

test("at the end of a cycle, faster runs propose new paces, changed on a yes (TASK-452)", async () => {
  const now = new Date();
  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - ((now.getDay() + 6) % 7),
  );
  const threeWeeksBefore = new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() - 21,
  );
  const plan: GymPlan = {
    ...LIFT_AND_RUN,
    program: { ...LIFT_AND_RUN.program!, starts_on: isoDate(threeWeeksBefore) },
  };
  mergePlans(OWNER, [plan]);
  // 10 km in 50 minutes two days ago: 5:00/km, faster than 5:30.
  const fast = {
    started_at: new Date(now.getTime() - 2 * 86400000).toISOString(),
    distance_m: 10000,
    duration_s: 3000,
    activity: "running",
  };
  const fetchFn = api([plan]);
  await shown(<GymDrawGuide fetchFn={fetchFn as unknown as typeof fetch} />, [fast]);
  expect(
    within(screen.getByTestId("gym-guide-new-paces")).getByText(
      "Your runs say 5:00/km over 10 km: update the paces?",
    ),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("gym-guide-new-paces-yes"));
  await act(async () => {});
  expect(screen.queryByTestId("gym-guide-new-paces")).toBeNull();
  const [kept] = plansOf(OWNER);
  expect(kept.program?.runner).toEqual({ pace_10k_s: 300, long_m: 12000 });
});

test("the days the answers moved: ↑ and =, «Adapts to how it went» turns it off (TASK-488)", async () => {
  mergePlans(OWNER, [LIFT_AND_RUN]);
  const fetchFn = api([LIFT_AND_RUN]);
  await shown(
    <GymPlansSheet
      visible
      onClose={jest.fn()}
      fetchFn={fetchFn as unknown as typeof fetch}
    />,
  );
  // Monday answered «Easy», Saturday «Hard» once; the other days nothing.
  // The marks are for the eye: the legend under them says what they are.
  const hidden = { includeHiddenElements: true };
  expect(screen.getByTestId("gym-plan-mark-1", hidden)).toHaveTextContent("↑");
  expect(screen.getByTestId("gym-plan-mark-6", hidden)).toHaveTextContent("=");
  expect(screen.getByTestId("gym-plan-mark-2", hidden)).toHaveTextContent(/^\s*$/);
  expect(
    screen.getByText("↑ one step more · = the same · ↓ one step back"),
  ).toBeOnTheScreen();
  const toggle = screen.getByTestId("gym-plan-adapt");
  expect(toggle).toHaveProp("value", true);

  await fireEvent(toggle, "valueChange", false);
  await act(async () => {});
  const off = plansOf(OWNER).find((one) => one.key === LIFT_AND_RUN.key)!;
  expect(off.program?.adapt).toEqual({ ...LIFT_AND_RUN.program!.adapt, off: true });
  expect(screen.queryByTestId("gym-plan-mark-1", hidden)).toBeNull();
  // Sent to the API with the plan.
  const sent = fetchFn.mock.calls.filter(([, init]) => init?.method === "PUT");
  expect(JSON.parse(String(sent.at(-1)?.[1]?.body)).program.adapt.off).toBe(true);

  // Through the guide, the answers stay with the plan.
  await fireEvent(screen.getByTestId("gym-plan-adapt"), "valueChange", true);
  await fireEvent.press(screen.getByTestId("gym-plan-weeks"));
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await fireEvent.press(screen.getByTestId("wizard-next"));
  await act(async () => {});
  const again = plansOf(OWNER).find((one) => one.key === LIFT_AND_RUN.key)!;
  expect(again.program?.adapt).toEqual(LIFT_AND_RUN.program!.adapt);
});

test("«Delete plan» in every step of the guide, not only the last", async () => {
  mergePlans(OWNER, [MUSCLE, LIFT_AND_RUN]);
  await shown(
    <GymPlansSheet
      visible
      onClose={jest.fn()}
      fetchFn={api([MUSCLE, LIFT_AND_RUN]) as unknown as typeof fetch}
    />,
  );
  // «Edit» opens on the plan's step: «Delete plan» is already there.
  await fireEvent.press(screen.getAllByTestId("gym-plan-edit")[0]);
  expect(screen.getByTestId("plan-delete")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("wizard-next"));
  expect(screen.getByTestId("plan-delete")).toBeOnTheScreen();

  // The same question as before; «Delete» takes the plan away.
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await fireEvent.press(screen.getByTestId("plan-delete"));
  const [title, , buttons] = alert.mock.calls[0];
  expect(title).toMatch(/^Delete “.+”\?$/);
  await act(async () => {
    buttons?.find((one) => one.style === "destructive")?.onPress?.();
  });
  expect(screen.getByTestId("gym-plans")).toBeOnTheScreen();
  expect(plansOf(OWNER)).toHaveLength(1);
  alert.mockRestore();
});

test("a new plan has nothing to delete", async () => {
  await shown(
    <GymPlansSheet
      visible
      startNew
      onClose={jest.fn()}
      fetchFn={api([]) as unknown as typeof fetch}
    />,
  );
  expect(screen.queryByTestId("plan-delete")).toBeNull();
});

test("a plan the API refuses says it is only on this phone (TASK-704)", async () => {
  const waiting = { ...MUSCLE, updated_at: new Date().toISOString() };
  keepPlan(OWNER, waiting.key, waiting);
  const refusing = jest.fn(async (url: string, init?: RequestInit) =>
    init?.method === "PUT"
      ? Response.json(
          {
            error: {
              code: "invalid_request",
              message: "no",
              suggested_distance_m: null,
            },
          },
          { status: 422 },
        )
      : String(url).includes("/me/gym-calendar")
        ? Response.json(calendar)
        : Response.json({ plans: [] }),
  );
  await shown(
    <GymPlansSheet
      visible
      onClose={() => {}}
      fetchFn={refusing as unknown as typeof fetch}
    />,
  );
  await act(async () => {});
  expect(
    within(screen.getByTestId("gym-plan-program")).getByTestId("gym-plan-refused"),
  ).toHaveTextContent(
    "Only on this phone: your account couldn't save this plan. Touch «Edit», check its days and save it again.",
  );
});

test("a plan waiting for a network says nothing of it (TASK-704)", async () => {
  keepPlan(OWNER, MUSCLE.key, MUSCLE);
  await shown(
    <GymPlansSheet
      visible
      onClose={() => {}}
      fetchFn={jest.fn().mockRejectedValue(new Error("no network"))}
    />,
  );
  await act(async () => {});
  expect(screen.getByTestId("gym-plan-program")).toBeOnTheScreen();
  expect(screen.queryByTestId("gym-plan-refused")).toBeNull();
});

test("in the week of the race the run's sign is on the race's day (TASK-704)", async () => {
  const now = new Date();
  const monday = now.getDate() - ((now.getDay() + 6) % 7);
  const day = (shift: number) =>
    isoDate(new Date(now.getFullYear(), now.getMonth(), monday + shift));
  const program = withRaceWeek({
    starts_on: day(-21),
    weeks: 4,
    mode: "same",
    step_kg: 0,
    sessions: [
      { day: 6, name: "Long run", items: [], run: { kind: "long", distance_m: 8000 } },
    ],
    custom: [],
    target: { sport: "run", distance_m: 10_000, on: day(6) },
  });
  expect(program.custom.map((one) => one.week)).toEqual([4]);
  mergePlans(OWNER, [{ ...MUSCLE, days: [6, 7], program }]);
  await shown(
    <GymPlansSheet
      visible
      onClose={() => {}}
      fetchFn={jest.fn().mockRejectedValue(new Error("no network"))}
    />,
  );
  const card = screen.getByTestId("gym-plan-program");
  expect(within(card).getByLabelText("Sun: Long run")).toBeTruthy();
  expect(within(card).queryByLabelText("Sat: Long run")).toBeNull();
  expect(
    within(within(card).getByLabelText("Sun: Long run")).getByTestId(
      "sport-icon-running",
      { includeHiddenElements: true },
    ),
  ).toBeTruthy();
});

test("opened on one plan: its page at once, and done with it the sheet closes (TASK-542)", async () => {
  mergePlans(OWNER, [MUSCLE, PUSH]);
  const onClose = jest.fn();
  await shown(
    <GymPlansSheet
      visible
      startPlan={PUSH.key}
      onClose={onClose}
      fetchFn={api([MUSCLE, PUSH]) as unknown as typeof fetch}
    />,
  );
  // The plan's page, as its row in the list opens it: not the list.
  expect(screen.queryByTestId("gym-plans")).toBeNull();
  expect(screen.getByText("STEP 3 OF 5")).toBeOnTheScreen();
  expect(screen.getByTestId("session-item-0")).toHaveTextContent(/Bench press/);

  // Deleted from there: back where it was touched, not to the list.
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await fireEvent.press(screen.getByTestId("plan-delete"));
  await act(async () => {
    alert.mock.calls[0][2]?.find((one) => one.style === "destructive")?.onPress?.();
  });
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(plansOf(OWNER).map((one) => one.key)).toEqual([MUSCLE.key]);
  alert.mockRestore();
});

test("a plan to open that is no longer there: the list", async () => {
  mergePlans(OWNER, [MUSCLE]);
  await shown(
    <GymPlansSheet
      visible
      startPlan="gone"
      onClose={jest.fn()}
      fetchFn={api([MUSCLE]) as unknown as typeof fetch}
    />,
  );
  expect(screen.getByTestId("gym-plans")).toBeOnTheScreen();
});
