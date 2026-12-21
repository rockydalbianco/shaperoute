/**
 * «Table» in «My plans» (TASK-506 A, the user's «Da guardare + Settimane»
 * of 2026-11-23): the whole plan on one page; a week's head opens the
 * guide's «Weeks»; «‹» goes back to the plans. And the card's next workout
 * (TASK-506 C).
 */
import calendar from "@shaperoute/shared-types/fixtures/gym-calendar.json";
import plans from "@shaperoute/shared-types/fixtures/gym-plans.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { GymPlan, Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { GymPlansSheet } from "./GymPlans";
import { forgetPlans, mergePlans } from "./plans";
import { saveUnitsChoice } from "../units/units";

// TASK-600: the switch of the plans with shapes, turned by the test below.
let mockShapesOn = false;
jest.mock("./shapePlansOn", () => ({
  get SHAPE_PLANS_ON() {
    return mockShapesOn;
  },
}));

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
const [PUSH, , MUSCLE, LIFT_AND_RUN, , , SHAPES] = plans.plans as GymPlan[];

function api(remote: GymPlan[]) {
  return jest.fn(async (url: string) =>
    String(url).includes("/me/gym-calendar")
      ? Response.json(calendar)
      : Response.json({ plans: remote }),
  );
}

async function shownPlans(remote: GymPlan[]) {
  mergePlans(OWNER, remote);
  await render(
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
        value={{ owner: OWNER, total: 3, list: [] } as unknown as ActivitiesDoor}
      >
        <GymPlansSheet
          visible
          onClose={jest.fn()}
          fetchFn={api(remote) as unknown as typeof fetch}
        />
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>,
  );
  await act(async () => {});
}

/**
 * The table shows the weeks of the cycle in progress «today», and the
 * fixtures' plans start on 2026-11-02: a fixed day, Monday 2026-11-23 (week
 * 4 of «Lift and run», the lighter one), keeps the columns the same every day
 * the tests run (on 2026-11-30 a new cycle began and «5 km» became «5.5 km»).
 */
const TODAY = new Date("2026-11-23T10:00:00");

beforeEach(() => {
  jest.useFakeTimers({ now: TODAY });
  jest.setSystemTime(TODAY);
  files.clear();
  forgetPlans();
});

afterEach(() => {
  jest.useRealTimers();
});

test("with miles in «Settings», the table writes the loads in lb (TASK-539 A)", async () => {
  saveUnitsChoice("mi");
  try {
    await shownPlans([MUSCLE, PUSH]);
    await fireEvent.press(screen.getByTestId("gym-plan-table-open"));
    expect(screen.getByTestId("plan-table-cell-0-1")).toHaveTextContent(
      /4 × 10.*132\.3/,
    );
    expect(screen.getByText("lb · touch a week to change it")).toBeOnTheScreen();
  } finally {
    // Back to the phone's units inside act: the table hears the change.
    await act(async () => saveUnitsChoice("phone"));
  }
});

test("«Table» shows the plan: a tab a workout, a row an exercise, a column a week", async () => {
  await shownPlans([MUSCLE, PUSH]);
  // A plan of before has no weeks, so no «Table».
  expect(screen.getAllByTestId("gym-plan-table-open")).toHaveLength(1);
  await fireEvent.press(screen.getByTestId("gym-plan-table-open"));

  expect(screen.getByRole("header", { name: "Table" })).toBeOnTheScreen();
  expect(screen.getByText(/^Muscle · 3 days/)).toBeOnTheScreen();
  expect(screen.getByTestId("plan-table-tab-0")).toHaveTextContent("A · Mon");
  for (const week of [1, 2, 3, 4]) {
    expect(screen.getByTestId(`plan-table-week-${week}`)).toHaveTextContent(
      new RegExp(`^Wk ${week}`),
    );
  }
  expect(screen.getByTestId("plan-table-week-4")).toHaveTextContent(/By hand/);
  expect(screen.getByText("Bench press")).toBeOnTheScreen();
  expect(screen.getByText("Push-up")).toBeOnTheScreen();
  // The bench press is not in the week written by hand.
  expect(screen.getByTestId("plan-table-cell-0-4")).toHaveTextContent("—");
  expect(screen.getByTestId("plan-table-cell-0-1")).toHaveTextContent(/4 × 10/);
  expect(screen.getByText("kg · touch a week to change it")).toBeOnTheScreen();

  // Another workout: its own exercises.
  await fireEvent.press(screen.getByTestId("plan-table-tab-1"));
  expect(screen.getByText("Lat pulldown")).toBeOnTheScreen();
  expect(screen.queryByText("Bench press")).toBeNull();

  // «‹»: back to the plans.
  await fireEvent.press(screen.getByTestId("plan-table-back"));
  expect(screen.getByTestId("gym-plans")).toBeOnTheScreen();
});

test("a week's head opens the guide's «Weeks»", async () => {
  await shownPlans([MUSCLE]);
  await fireEvent.press(screen.getByTestId("gym-plan-table-open"));
  await fireEvent.press(screen.getByTestId("plan-table-week-2"));
  expect(screen.getByText("STEP 4 OF 5")).toBeOnTheScreen();
  expect(screen.getByTestId("wizard-week-4")).toHaveTextContent(/By hand/);
});

test("run days are a row each, the lighter week says so", async () => {
  await shownPlans([LIFT_AND_RUN]);
  await fireEvent.press(screen.getByTestId("gym-plan-table-open"));
  expect(screen.getByTestId("plan-table-week-4")).toHaveTextContent(/Lighter/);
  await fireEvent.press(screen.getByTestId("plan-table-tab-1"));
  expect(screen.getByTestId("plan-table-tab-1")).toHaveTextContent("Run · Tue");
  const table = screen.getByTestId("plan-table");
  expect(within(table).getByText("Easy run")).toBeOnTheScreen();
  expect(screen.getByTestId("plan-table-cell-0-1")).toHaveTextContent("5 km");
});

test("a plan with shapes: off, none in the table; on, a run's shape under its km (TASK-600)", async () => {
  await shownPlans([SHAPES]);
  await fireEvent.press(screen.getByTestId("gym-plan-table-open"));
  expect(screen.getByTestId("plan-table-tab-0")).toHaveTextContent("Run · Tue");
  expect(screen.getByTestId("plan-table-cell-0-1")).toHaveTextContent("4 km");
  expect(screen.queryByText("Circle")).toBeNull();
  await fireEvent.press(screen.getByTestId("plan-table-back"));

  mockShapesOn = true;
  try {
    await fireEvent.press(screen.getByTestId("gym-plan-table-open"));
    expect(screen.getByTestId("plan-table-cell-0-1")).toHaveTextContent(/4 km.*Circle/);
    expect(screen.getByTestId("plan-table-cell-0-2")).toHaveTextContent(/Heart/);
  } finally {
    mockShapesOn = false;
  }
});

test("the card says the next workout and how many of this week are done (TASK-506 C)", async () => {
  await shownPlans([MUSCLE, PUSH]);
  const card = screen.getByTestId("gym-plan-program");
  expect(within(card).getByTestId("gym-plan-next-title")).toHaveTextContent(
    /^(Today|Tomorrow|Mon|Tue|Wed|Thu|Fri|Sat|Sun) · [ABC]$/,
  );
  expect(within(card).getByTestId("gym-plan-done")).toHaveTextContent(
    /^This week: \d of \d done$/,
  );
});
