/**
 * «Workouts», the second page of the training mode (TASK-490 part A): the
 * plans, the month and its workouts, the exercises of the plans; without
 * an account, «Log in».
 */
import calendar from "@shaperoute/shared-types/fixtures/gym-calendar.json";
import plans from "@shaperoute/shared-types/fixtures/gym-plans.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { GymCalendar, GymPlan, Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { forgetPlans } from "../gym/plans";
import { DrawingsContext, type DrawingsDoor } from "../social/drawingsDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import {
  planEntries,
  timesLine,
  TrainingWorkoutsPage,
  workoutLine,
  workoutsOf,
} from "./TrainingWorkoutsPage";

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
const [PUSH] = plans.plans as GymPlan[];

/** The API: its plans and the calendar. */
function api(remote: GymPlan[]) {
  return jest.fn(async (url: string) => {
    if (String(url).includes("/me/gym-calendar")) {
      return Response.json(calendar);
    }
    return Response.json({ plans: remote });
  });
}

type PageProps = {
  fetchFn: jest.Mock;
  /** The session open; null: nobody signed in. */
  token?: string | null;
  /** How many activities the account has: one more, and the month is read
   * again. */
  total?: number;
  onLogIn?: () => void;
  open?: jest.Mock;
};

function Page({
  fetchFn,
  token = session.token,
  total = 3,
  onLogIn = () => {},
  open,
}: PageProps) {
  return (
    <FollowsContext.Provider
      value={
        {
          apiUrl: "http://api",
          account: {
            state:
              token !== null
                ? { status: "signedIn", session: { ...(session as Session), token } }
                : { status: "signedOut" },
            sessionEnded: () => {},
          },
          openProfile: () => {},
        } as unknown as FollowsDoor
      }
    >
      <ActivitiesContext.Provider
        value={
          {
            owner: token !== null ? OWNER : null,
            total,
            list: [],
          } as unknown as ActivitiesDoor
        }
      >
        <DrawingsContext.Provider value={{ open } as unknown as DrawingsDoor}>
          <TrainingWorkoutsPage
            onLogIn={onLogIn}
            fetchFn={fetchFn as unknown as typeof fetch}
          />
        </DrawingsContext.Provider>
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>
  );
}

async function shown(
  signedIn: boolean,
  fetchFn: jest.Mock,
  onLogIn = jest.fn(),
  open = jest.fn(),
) {
  const token = signedIn ? session.token : null;
  const page = await render(
    <Page fetchFn={fetchFn} token={token} onLogIn={onLogIn} open={open} />,
  );
  await act(async () => {});
  return page;
}

beforeEach(() => {
  files.clear();
  forgetPlans();
});

afterEach(() => jest.useRealTimers());

test("the workouts of the month, the latest first", () => {
  const ids = workoutsOf(calendar as GymCalendar).map((workout) => workout.id);
  expect(ids[0]).not.toBe("ab00000000000001");
  expect(ids.at(-1)).toBe("ab00000000000001");
  expect(ids).toHaveLength(
    (calendar as GymCalendar).days.flatMap((day) => day.workouts).length,
  );
});

test("a workout: its day, its plan or «Workout at the gym», its time", () => {
  const now = new Date("2026-11-06T12:00:00");
  expect(
    workoutLine(
      {
        id: "a",
        started_at: "2026-11-05T17:00:00",
        duration_s: 3300,
        drawing_id: null,
        plan: "Push",
      },
      now,
    ),
  ).toBe("Yesterday · Push · 55:00");
  expect(
    workoutLine(
      { id: "b", started_at: "2026-11-06T08:00:00", duration_s: 600, drawing_id: null },
      now,
    ),
  ).toBe("Today · Workout at the gym · 10:00");
});

test("«{n} times» under «This month», «0 times» too, and «1 time»", () => {
  expect(timesLine(0)).toBe("0 times");
  expect(timesLine(1)).toBe("1 time");
  expect(timesLine(12)).toBe("12 times");
});

test("the exercises of the plans, once each, without empty names", () => {
  const entries = planEntries([
    {
      items: [
        { exercise: "bench_press", kind: "load", sets: 4 },
        { name: "Sled push", kind: "load", sets: 3 },
        { name: "  ", kind: "load", sets: 3 },
      ],
    },
    { items: [{ exercise: "bench_press", kind: "load", sets: 3 }] },
  ]);
  expect(entries).toEqual([
    { exercise: "bench_press", kind: "load" },
    { name: "Sled push", kind: "load" },
  ]);
});

test("without an account, «Log in» goes to «Profile»", async () => {
  const onLogIn = jest.fn();
  const fetchFn = api([]);
  await shown(false, fetchFn, onLogIn);
  expect(screen.getByRole("header", { name: "Workouts" })).toBeOnTheScreen();
  expect(
    screen.getByText("Log in to keep your plans and see your workouts."),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("training-log-in"));
  expect(onLogIn).toHaveBeenCalledTimes(1);
  expect(fetchFn).not.toHaveBeenCalled();
});

test("with an account: the plans, the month with its workouts, the exercises", async () => {
  await shown(true, api([PUSH]));
  expect(screen.getByRole("header", { name: "My plans" })).toBeOnTheScreen();
  expect(screen.getByTestId(`training-plan-${PUSH.key}`)).toBeOnTheScreen();
  expect(screen.getByText(PUSH.name)).toBeOnTheScreen();
  // Under the «This month» title, the month is not said again (TASK-535 E).
  expect(screen.getByRole("header", { name: "This month" })).toBeOnTheScreen();
  expect(screen.getByText(`${calendar.count} times`)).toBeOnTheScreen();
  expect(screen.queryByText(/^This month: /)).toBeNull();
  for (const workout of workoutsOf(calendar as GymCalendar)) {
    expect(screen.getByTestId(`training-done-${workout.id}`)).toBeOnTheScreen();
  }
  expect(screen.getByRole("header", { name: "Exercises" })).toBeOnTheScreen();
  expect(screen.getByTestId("training-find-exercise")).toBeOnTheScreen();
});

test("«Find an exercise» opens the catalog", async () => {
  await shown(true, api([PUSH]));
  await fireEvent.press(screen.getByTestId("training-find-exercise"));
  expect(screen.getByPlaceholderText(/./)).toBeOnTheScreen();
});

test("«How it works» is at the end, with «How plans work» (part E)", async () => {
  await shown(true, api([PUSH]));
  expect(screen.getByRole("header", { name: "How it works" })).toBeOnTheScreen();
  // The page has no grid: its first step is its own (TASK-539 part A).
  expect(screen.getByText("Find an exercise or start from a plan")).toBeOnTheScreen();
  expect(screen.queryByText("Pick an exercise from the grid")).toBeNull();
  expect(screen.getByText("Log each set: the rest starts by itself")).toBeOnTheScreen();
  expect(screen.getByTestId("training-how-plans")).toBeOnTheScreen();
});

test("a plan touched opens on its page, not on the list (TASK-542)", async () => {
  await shown(true, api([PUSH]));
  await fireEvent.press(screen.getByTestId(`training-plan-${PUSH.key}`));
  expect(screen.getByTestId("gym-plan")).toBeOnTheScreen();
  expect(screen.queryByTestId("gym-plans")).toBeNull();
});

test("a workout done with a post opens it; one without is words only (TASK-542)", async () => {
  const open = jest.fn();
  await shown(true, api([PUSH]), jest.fn(), open);
  const done = workoutsOf(calendar as GymCalendar);
  const posted = done.find((one) => one.drawing_id !== null)!;
  const bare = done.find((one) => one.drawing_id === null)!;
  await fireEvent.press(screen.getByTestId(`training-done-${posted.id}`));
  expect(open).toHaveBeenCalledWith({ id: posted.drawing_id });
  expect(screen.getByTestId(`training-done-${posted.id}`)).toHaveProp(
    "accessibilityRole",
    "button",
  );
  expect(screen.getByTestId(`training-done-${bare.id}`)).toHaveProp(
    "accessibilityRole",
    "text",
  );
});

// A gym with no signal (TASK-680): the month read last stays; when none was
// read, the page says why, and does not look like a month without workouts.

const TIMES = `${calendar.count} times`;
const NO_SIGNAL = /^No connection\. Check the network and try again\./;

/** The API of a phone that has a signal, or not. */
function inTheGym(signal: boolean) {
  const phone = { signal, months: 0 };
  const online = api([]);
  const fetchFn = jest.fn(async (url: string) => {
    if (String(url).includes("/me/gym-calendar")) {
      phone.months += 1;
    }
    if (!phone.signal) {
      throw new TypeError("Network request failed");
    }
    return online(url);
  });
  return { phone, fetchFn };
}

test("no month read yet: why, and «Try again», which asks again", async () => {
  const { phone, fetchFn } = inTheGym(false);
  await shown(true, fetchFn);
  expect(await screen.findByText(NO_SIGNAL)).toBeOnTheScreen();
  expect(screen.queryByText("0 times")).toBeNull();
  expect(phone.months).toBe(1);

  // Still no signal: asked, and said again.
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText(NO_SIGNAL)).toBeOnTheScreen();
  expect(phone.months).toBe(2);

  phone.signal = true;
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText(TIMES)).toBeOnTheScreen();
  expect(screen.queryByText(NO_SIGNAL)).toBeNull();
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
});

test("while the month is on its way the page says so", async () => {
  let come: () => void = () => {};
  const waits = new Promise<void>((resolve) => {
    come = resolve;
  });
  const online = api([]);
  const fetchFn = jest.fn(async (url: string) => {
    await waits;
    return online(url);
  });
  await shown(true, fetchFn);
  expect(screen.getByText("Loading…")).toBeOnTheScreen();
  await act(async () => come());
  expect(await screen.findByText(TIMES)).toBeOnTheScreen();
  expect(screen.queryByText("Loading…")).toBeNull();
});

test("a later read that fails leaves the month and its workouts", async () => {
  const { phone, fetchFn } = inTheGym(true);
  const page = await shown(true, fetchFn);
  expect(await screen.findByText(TIMES)).toBeOnTheScreen();
  phone.signal = false;
  await page.rerender(<Page fetchFn={fetchFn} total={4} />);
  await act(async () => {});
  expect(phone.months).toBe(2);
  expect(screen.getByText(TIMES)).toBeOnTheScreen();
  for (const workout of workoutsOf(calendar as GymCalendar)) {
    expect(screen.getByTestId(`training-done-${workout.id}`)).toBeOnTheScreen();
  }
  expect(screen.queryByText(NO_SIGNAL)).toBeNull();
});

test("another account does not see the month of the one before", async () => {
  const { phone, fetchFn } = inTheGym(true);
  const page = await shown(true, fetchFn);
  expect(await screen.findByText(TIMES)).toBeOnTheScreen();
  phone.signal = false;
  await page.rerender(<Page fetchFn={fetchFn} token="another" />);
  expect(screen.queryByText(TIMES)).toBeNull();
  expect(await screen.findByText(NO_SIGNAL)).toBeOnTheScreen();
  expect(screen.queryByText(TIMES)).toBeNull();
});

test("in a new month last month's workouts do not stay in its place", async () => {
  // Only the clock is the test's: the timers stay real.
  jest.useFakeTimers({
    now: new Date(2026, 10, 30, 20),
    doNotFake: [
      "nextTick",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "setImmediate",
      "clearImmediate",
      "setInterval",
      "clearInterval",
      "setTimeout",
      "clearTimeout",
    ],
  });
  const { phone, fetchFn } = inTheGym(true);
  const page = await shown(true, fetchFn);
  expect(await screen.findByText(TIMES)).toBeOnTheScreen();
  phone.signal = false;
  jest.setSystemTime(new Date(2026, 11, 1, 8));
  await page.rerender(<Page fetchFn={fetchFn} total={4} />);
  expect(await screen.findByText(NO_SIGNAL)).toBeOnTheScreen();
  expect(screen.queryByText(TIMES)).toBeNull();
});
