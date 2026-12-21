import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import type { Session } from "@shaperoute/shared-types";
import calendar from "@shaperoute/shared-types/fixtures/activity-calendar.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { AccessibilityInfo } from "react-native";

import { answers } from "../account/testing";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";

import { category, compose, defaultChoice } from "./compose";
import { resetChoicesForTests } from "./stretchChoices";
import { ENTER_GAP_MS, ENTER_MS, StretchHome } from "./StretchHome";
import { facesOf } from "./CategoryTile";

// The pages have their own safe-area edges (TASK-540, O21).
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../stretchSport/StretchSessionHost", () => ({
  startCategorySession: jest.fn(),
}));

const { startCategorySession } = jest.requireMock<{ startCategorySession: jest.Mock }>(
  "../stretchSport/StretchSessionHost",
);

/** 2026-11-27 is a Friday. */
const at = (hour: number) => new Date(2026, 10, 27, hour);

async function show(now: Date) {
  await render(<StretchHome now={now} />);
  // Every part has come in.
  await act(() => jest.advanceTimersByTimeAsync(ENTER_MS + 6 * ENTER_GAP_MS));
}

function press(testID: string) {
  return act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  resetChoicesForTests();
  startCategorySession.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe("the stretching home", () => {
  it("proposes the routine of the hour in «Today» and starts it", async () => {
    await show(at(7));
    expect(screen.getByRole("header", { name: "Morning" })).toBeOnTheScreen();
    await press("stretch-today-start");
    const morning = category("morning");
    const routine = compose(morning, defaultChoice(morning));
    expect(startCategorySession).toHaveBeenCalledWith("morning", 5, routine.exercises);
  });

  it("proposes the desk on a working afternoon and bed late at night", async () => {
    await show(at(15));
    expect(screen.getByRole("header", { name: "Desk break" })).toBeOnTheScreen();
    await screen.unmount();
    await show(at(23));
    expect(screen.getByRole("header", { name: "Bedtime" })).toBeOnTheScreen();
  });

  it("shows the five groups, each category a tile: one for a sport, one for intimacy", async () => {
    await show(at(7));
    for (const title of ["Body", "Moments", "Sports", "Intimacy", "More"]) {
      expect(screen.getByRole("header", { name: title })).toBeOnTheScreen();
    }
    for (const hint of [
      "12 areas",
      "7 moments",
      "Before and after",
      "Hips, pelvis, lower back and breath",
      "Goals and gentle starts",
    ]) {
      expect(screen.getByText(hint)).toBeOnTheScreen();
    }
    // 12 areas, 7 moments, 14 sports, intimacy, 5 more.
    expect(screen.getAllByTestId(/^stretch-tile-[A-Za-z_]+$/)).toHaveLength(
      12 + 7 + 14 + 1 + 5,
    );
    expect(screen.getByTestId("stretch-tile-neck")).toHaveTextContent(/Neck/);
    expect(screen.getByTestId("stretch-tile-neck")).toHaveTextContent(/3 · 5 · 10 min/);
    expect(screen.getByTestId("stretch-tile-running_after")).toHaveTextContent(
      /Running.*Before · After/,
    );
    expect(screen.queryByTestId("stretch-tile-running_before")).toBeNull();
    expect(screen.getByTestId("stretch-tile-splits")).toHaveTextContent(/Splits/);
    expect(screen.getByTestId("stretch-tile-intimacy_before")).toHaveTextContent(
      /Intimacy.*Before · After · 5 · 10 min/,
    );
    expect(screen.getByText("Stop if it hurts.")).toBeOnTheScreen();
  });

  it("shows each sport with a figure of its own, though most begin with the same stretch", () => {
    const sports = [
      "running",
      "cycling",
      "skiing",
      "snowboarding",
      "skiTouring",
      "gym",
      "hiking",
      "football",
    ].map((sport) => category(`${sport}_after`));
    // After all of these the first stretch is the thigh's.
    expect(new Set(sports.map((of) => of.exercises[0])).size).toBe(1);
    const faces = facesOf(sports).map((exercise) => exercise.key);
    expect(new Set(faces).size).toBe(sports.length);
    expect(faces[0]).toBe("quad");
    faces.forEach((key, n) => {
      expect(sports[n].exercises).toContain(key);
    });
    // One with nothing left of its own shows its first.
    const neck = category("neck");
    expect(facesOf([neck, neck, neck, neck, neck, neck, neck]).pop()?.key).toBe(
      neck.exercises[0],
    );
  });

  it("gives the moments and the sports a sign in the corner, the body's areas none", async () => {
    await show(at(7));
    const icons = screen.getAllByTestId(/^stretch-tile-.*-icon$/);
    // Seven moments, and thirteen of the fourteen sports: no racket in Lucide.
    expect(icons).toHaveLength(7 + 13);
    expect(screen.getByTestId("stretch-tile-bedtime-icon")).toBeOnTheScreen();
    expect(screen.getByTestId("stretch-tile-running_after-icon")).toBeOnTheScreen();
    expect(screen.queryByTestId("stretch-tile-racket_after-icon")).toBeNull();
    expect(screen.queryByTestId("stretch-tile-neck-icon")).toBeNull();
    expect(screen.queryByTestId("stretch-tile-intimacy_before-icon")).toBeNull();
    expect(screen.queryByTestId("stretch-tile-splits-icon")).toBeNull();
  });

  it("opens a category's page from its tile, and «Today»'s from the line under «Start»", async () => {
    await show(at(7));
    expect(screen.queryByTestId("stretch-category")).toBeNull();
    await press("stretch-tile-hips");
    expect(screen.getByTestId("stretch-category")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Hips & pelvis" })).toBeOnTheScreen();
    await press("stretch-category-close");
    expect(screen.queryByTestId("stretch-category")).toBeNull();
    await press("stretch-today-see");
    expect(screen.getByTestId("stretch-minutes-5")).toBeOnTheScreen();
  });

  it("opens a sport on its «After», with «Before» one touch away", async () => {
    await show(at(7));
    await press("stretch-tile-cycling_after");
    expect(screen.getByRole("header", { name: "Cycling" })).toBeOnTheScreen();
    expect(
      screen.getByTestId("stretch-when-after").props.accessibilityState.checked,
    ).toBe(true);
  });

  it("uses the last choice of the category «Today» proposes", async () => {
    await show(at(7));
    await press("stretch-today-see");
    await press("stretch-minutes-10");
    await press("stretch-category-start");
    startCategorySession.mockClear();
    // Back on the home, «Today» is now ten minutes.
    expect(
      within(screen.getByTestId("stretch-today")).getByText("10 min"),
    ).toBeOnTheScreen();
    await press("stretch-today-start");
    expect(startCategorySession.mock.calls[0].slice(0, 2)).toEqual(["morning", 10]);
  });

  it("lists the four yoga courses that are stretching too, saved as stretching (TASK-531 part C)", async () => {
    await show(at(7));
    const courses = within(screen.getByTestId("stretch-courses"));
    expect(
      courses
        .getAllByTestId(/^yoga-course-course_[a-z]+$/)
        .map((one) => one.props.testID),
    ).toEqual([
      "yoga-course-course_toes",
      "yoga-course-course_splits",
      "yoga-course-course_desk",
      "yoga-course-course_runners",
    ]);
    await press("yoga-course-course_desk");
    await press("yoga-course-start");
    expect(startCategorySession).toHaveBeenLastCalledWith(
      "course_desk_d01",
      5,
      expect.any(Array),
      undefined,
    );
  });

  it("is there at once with «Reduce Motion» on", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await render(<StretchHome now={at(7)} />);
    await act(() => jest.advanceTimersByTimeAsync(0));
    expect(screen.getByTestId("stretch-home")).toBeOnTheScreen();
    expect(screen.getByTestId("stretch-tile-toes")).toBeOnTheScreen();
  });
});

/** The test ids in the rendered tree, in the order of the page. */
function testIDs(node: unknown): string[] {
  if (node === null || typeof node !== "object") {
    return [];
  }
  if (Array.isArray(node)) {
    return node.flatMap(testIDs);
  }
  const { props, children } = node as {
    props?: { testID?: string };
    children?: unknown[] | null;
  };
  return [
    ...(typeof props?.testID === "string" ? [props.testID] : []),
    ...testIDs(children ?? null),
  ];
}

describe("the home split in two for the Stretching mode (TASK-526 part B)", () => {
  it("«today» has the routine of the moment and «My routines», no group", async () => {
    await render(<StretchHome now={at(7)} part="today" />);
    await act(() => jest.advanceTimersByTimeAsync(ENTER_MS + 6 * ENTER_GAP_MS));
    expect(screen.getByRole("header", { name: "Morning" })).toBeOnTheScreen();
    expect(screen.queryByTestId("stretch-shortcuts")).toBeNull();
    expect(screen.queryByTestId("stretch-tile-neck")).toBeNull();
    expect(screen.queryByTestId("stretch-courses")).toBeNull();
  });

  it("«today» puts `over` above the routine and `under` after it", async () => {
    const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
    const under = jest.fn(() => <Text testID="under">under</Text>);
    await render(
      <StretchHome
        now={at(7)}
        part="today"
        over={<Text testID="over">over</Text>}
        under={under}
      />,
    );
    await act(() => jest.advanceTimersByTimeAsync(ENTER_MS + 6 * ENTER_GAP_MS));
    expect(testIDs(screen.toJSON())).toEqual(
      expect.arrayContaining(["over", "stretch-today", "under"]),
    );
    const order = testIDs(screen.toJSON()).filter((id) =>
      ["over", "stretch-today", "under"].includes(id),
    );
    expect(order).toEqual(["over", "stretch-today", "under"]);
    // Signed out, no week.
    expect(under).toHaveBeenLastCalledWith(null);
  });

  it("«routines» has the shortcuts, the groups and the courses, no «Today»", async () => {
    await render(<StretchHome now={at(7)} part="routines" />);
    await act(() => jest.advanceTimersByTimeAsync(ENTER_MS + 6 * ENTER_GAP_MS));
    expect(screen.queryByTestId("stretch-today")).toBeNull();
    expect(screen.getByTestId("stretch-shortcuts")).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^stretch-tile-[A-Za-z_]+$/)).toHaveLength(
      12 + 7 + 14 + 1 + 5,
    );
    expect(screen.getByTestId("stretch-courses")).toBeOnTheScreen();
  });
});

describe("the week and the sport just done, for whoever is signed in", () => {
  const door = {
    apiUrl: "http://api",
    account: {
      state: { status: "signedIn", session: session as Session },
      sessionEnded: () => {},
    },
    openProfile: () => {},
  } as unknown as FollowsDoor;

  /** November's calendar with these activities, each on its day. */
  function month(...activities: { sport: string; began: Date; minutes: number }[]) {
    return {
      status: 200,
      body: {
        ...calendar,
        days: activities.map(({ sport, began, minutes }, n) => ({
          day: began.getDate(),
          activities: [
            {
              ...calendar.days[0].activities[0],
              id: `ab000000000002${String(n).padStart(2, "0")}`,
              activity: sport,
              started_at: began.toISOString(),
              duration_s: minutes * 60,
            },
          ],
        })),
      },
    };
  }

  async function showSignedIn(now: Date, fetchFn: jest.Mock) {
    await render(
      <FollowsContext.Provider value={door}>
        <StretchHome now={now} fetchFn={fetchFn} />
      </FollowsContext.Provider>,
    );
    await act(() => jest.advanceTimersByTimeAsync(ENTER_MS + 6 * ENTER_GAP_MS));
  }

  it("shows no week and goes by the hour without an account", async () => {
    await show(at(15));
    expect(screen.queryByTestId("stretch-week")).toBeNull();
    expect(screen.getByRole("header", { name: "Desk break" })).toBeOnTheScreen();
  });

  it("shows the week's sessions, read from the calendar of the activities", async () => {
    const fetchFn = answers(
      month(
        { sport: "stretching", began: new Date(2026, 10, 23, 7), minutes: 5 },
        { sport: "stretching", began: new Date(2026, 10, 25, 21), minutes: 10 },
        { sport: "running", began: new Date(2026, 10, 24, 18), minutes: 40 },
      ),
    );
    await showSignedIn(at(15), fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toContain("/me/activity-calendar?");
    expect(url).toContain("month=2026-11");
    expect(init?.method).toBe("GET");
    expect(screen.getByText("2 sessions · 15 min")).toBeOnTheScreen();
    expect(screen.getByTestId("stretch-week-day-0-done")).toBeOnTheScreen();
    expect(screen.getByTestId("stretch-week-day-2-done")).toBeOnTheScreen();
    // The run was three days ago: the hour decides.
    expect(screen.getByRole("header", { name: "Desk break" })).toBeOnTheScreen();
  });

  it("proposes the «After» of a sport done in the last three hours", async () => {
    const fetchFn = answers(
      month({ sport: "running", began: new Date(2026, 10, 27, 13), minutes: 45 }),
    );
    await showSignedIn(at(15), fetchFn);
    expect(screen.getByRole("header", { name: "Running · After" })).toBeOnTheScreen();
    expect(screen.getByText("After your activity today")).toBeOnTheScreen();
    expect(screen.getByText("0 sessions · 0 min")).toBeOnTheScreen();
    await press("stretch-today-start");
    expect(startCategorySession.mock.calls[0][0]).toBe("running_after");
  });

  it("stays as it was when the API has no calendar", async () => {
    const fetchFn = answers({ status: 404, body: {} });
    await showSignedIn(at(7), fetchFn);
    expect(screen.queryByTestId("stretch-week")).toBeNull();
    expect(screen.getByRole("header", { name: "Morning" })).toBeOnTheScreen();
  });
});
