/**
 * The pilot's goal for the year in the logbook (TASK-655 part B, the user's
 * answers and texts of 2026-12-23): «My goal for {year}» under the page's
 * two columns, its sheet with hours and flights, a thin bar under «This
 * year» on the card, a past year's goal in its row of «By year». Both
 * switches are on here only, as if turned on.
 */
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { LatLon, Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import type { Activity } from "../api/activities";
import { forgetMyGear } from "../gear/gearStore";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { Logbook } from "./LogbookCard";
import { forgetLogbook } from "./logbookData";
import { LOGBOOK_GOAL_FILE, phoneGoalShelf } from "./logbookGoal";
import { LogbookPage } from "./LogbookPage";
import { viewOf } from "./useLogbook";

jest.mock("./logbookSwitch", () => ({ LOGBOOK_ON: true }));
// On here, as if turned on; the last test turns it off again.
let mockGoalOn = true;
jest.mock("./logbookGoalSwitch", () => ({
  get LOGBOOK_GOAL_ON() {
    return mockGoalOn;
  },
}));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const AVENA: LatLon = [46.0222, 11.7975];
const THIS_YEAR = new Date().getFullYear();
const LAST_YEAR = THIS_YEAR - 1;
const HOUR = 3600;

function flight(i: number, over: Partial<Activity> = {}, year = THIS_YEAR): Activity {
  return {
    id: `f${String(i).padStart(15, "0")}`,
    started_at: new Date(year, 5, 1 + i, 10).toISOString(),
    place: "Feltre",
    shape: null,
    word: null,
    style: null,
    title: null,
    distance_m: 10_000,
    duration_s: HOUR,
    score: null,
    fidelity: null,
    activity: "paragliding",
    route_preview: null,
    track_preview: [AVENA],
    ...over,
  };
}

function fakeApi(runs: Activity[]) {
  return jest.fn(async (url: string) => {
    if (url.includes("/me/activities")) {
      return Response.json({ activities: runs, next: null, total: runs.length });
    }
    if (url.includes("/me/gear")) {
      return Response.json({ gear: [] });
    }
    if (url.includes("/flying-sites")) {
      return Response.json({ sites: [], more: false, attribution: "" });
    }
    throw new Error(`Not asked here: ${url}`);
  });
}

async function shown(runs: Activity[]) {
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
        value={{ open: jest.fn(), total: runs.length } as unknown as ActivitiesDoor}
      >
        <Logbook fetchFn={fakeApi(runs) as unknown as typeof fetch} cascade={0} />
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>,
  );
  await act(async () => {});
}

async function openPage() {
  await fireEvent.press(screen.getByTestId("logbook-card"));
  await act(async () => {});
}

async function write(hours: string, flights: string) {
  await fireEvent.changeText(screen.getByTestId("logbook-goal-hours-field"), hours);
  await fireEvent.changeText(screen.getByTestId("logbook-goal-flights-field"), flights);
}

function goalFiles(): string[] {
  return [...files.keys()].filter((name) =>
    name.includes(LOGBOOK_GOAL_FILE.replace(".json", "")),
  );
}

function keptFile(): string | undefined {
  const [name] = goalFiles().filter((one) => !one.endsWith(".copy"));
  return name === undefined ? undefined : files.get(name);
}

beforeEach(() => {
  mockGoalOn = true;
  files.clear();
  forgetLogbook();
  forgetMyGear();
});

test("written by the pilot, a bar for each number, on the page and the card", async () => {
  await shown([flight(1), flight(2)]);
  expect(
    screen.queryByTestId("logbook-card-goal", { includeHiddenElements: true }),
  ).toBeNull();
  await openPage();
  expect(screen.getByText(`My goal for ${THIS_YEAR}`)).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("logbook-goal-set"));
  expect(screen.getByTestId("logbook-goal-sheet")).toBeOnTheScreen();
  expect(screen.queryByTestId("logbook-goal-remove")).toBeNull();
  expect(screen.getByTestId("logbook-goal-save")).toBeDisabled();
  await write("10", "4");
  await fireEvent.press(screen.getByTestId("logbook-goal-save"));
  await act(async () => {});

  expect(screen.getByTestId("logbook-goal-row")).toHaveTextContent(
    /2 h of 10 h.*2 of 4 flights.*Edit/,
  );
  expect(screen.getByTestId("logbook-goal-hours").props.accessibilityValue).toEqual({
    min: 0,
    max: 10,
    now: 2,
  });
  expect(screen.getByTestId("logbook-goal-flights-fill")).toHaveStyle({ width: "50%" });
  // This year's goal is in its section, not in its row of «By year».
  expect(screen.getByTestId(`logbook-year-${THIS_YEAR}`)).not.toHaveTextContent(
    /of 10 h/,
  );
  expect(JSON.parse(keptFile() ?? "null")).toEqual({
    [String(THIS_YEAR)]: { hours: 10, flights: 4 },
  });

  await fireEvent.press(screen.getByTestId("logbook-close"));
  expect(
    screen.getByTestId("logbook-card-goal", { includeHiddenElements: true }),
  ).toBeTruthy();
  expect(screen.getByTestId("logbook-card").props.accessibilityLabel).toMatch(
    new RegExp(`My goal for ${THIS_YEAR}: 2 h of 10 h, 2 of 4 flights`),
  );
});

test("past the goal the bar stays full and the true number is read", async () => {
  await shown([flight(1), flight(2), flight(3)]);
  await openPage();
  await fireEvent.press(screen.getByTestId("logbook-goal-set"));
  await write("2", "1");
  await fireEvent.press(screen.getByTestId("logbook-goal-save"));
  await act(async () => {});
  expect(screen.getByTestId("logbook-goal-row")).toHaveTextContent(
    /3 h of 2 h.*3 of 1 flight/,
  );
  expect(screen.getByTestId("logbook-goal-hours-fill")).toHaveStyle({ width: "100%" });
  expect(screen.getByTestId("logbook-goal-flights-fill")).toHaveStyle({
    width: "100%",
  });
  expect(screen.queryByText(/behind|reached|missed/i)).toBeNull();
});

test("read back the next time, edited and removed", async () => {
  await shown([flight(1)]);
  await openPage();
  await fireEvent.press(screen.getByTestId("logbook-goal-set"));
  await write("50", "");
  await fireEvent.press(screen.getByTestId("logbook-goal-save"));
  await act(async () => {});
  await screen.unmount();
  forgetLogbook();

  await shown([flight(1)]);
  expect(
    screen.getByTestId("logbook-card-goal-hours", { includeHiddenElements: true }),
  ).toBeTruthy();
  expect(
    screen.queryByTestId("logbook-card-goal-flights", { includeHiddenElements: true }),
  ).toBeNull();
  await openPage();
  expect(screen.getByTestId("logbook-goal-row")).toHaveTextContent(/1 h of 50 h/);
  await fireEvent.press(screen.getByTestId("logbook-goal-edit"));
  expect(screen.getByTestId("logbook-goal-hours-field").props.value).toBe("50");
  expect(screen.getByTestId("logbook-goal-flights-field").props.value).toBe("");
  await fireEvent.press(screen.getByTestId("logbook-goal-remove"));
  await act(async () => {});
  expect(screen.getByTestId("logbook-goal-set")).toBeOnTheScreen();
  expect(goalFiles()).toEqual([]);
});

test("a new year starts with no goal; last year's stays in its row", async () => {
  phoneGoalShelf.save({ [String(LAST_YEAR)]: { hours: 50, flights: 40 } });
  await shown([flight(1), flight(2, {}, LAST_YEAR), flight(3, {}, LAST_YEAR)]);
  expect(
    screen.queryByTestId("logbook-card-goal", { includeHiddenElements: true }),
  ).toBeNull();
  await openPage();
  expect(screen.getByTestId("logbook-goal-set")).toHaveTextContent(
    `Set my goal for ${THIS_YEAR}`,
  );
  expect(screen.getByTestId(`logbook-year-${LAST_YEAR}`)).toHaveTextContent(
    /2 h of 50 h · 2 of 40 flights/,
  );
  expect(screen.getByTestId(`logbook-year-${THIS_YEAR}`)).not.toHaveTextContent(/ of /);
});

test("a broken file is no goal, never an error", async () => {
  phoneGoalShelf.save({ [String(THIS_YEAR)]: { hours: 50 } });
  for (const name of goalFiles()) {
    files.set(name, "{ not json");
  }
  await shown([flight(1)]);
  await openPage();
  expect(screen.getByTestId("logbook-goal-set")).toBeOnTheScreen();
  expect(screen.queryByTestId("logbook-goal-row")).toBeNull();
});

test("a goal can be set before the year's first flight", async () => {
  await shown([flight(1, { activity: "running" })]);
  await openPage();
  expect(screen.getByTestId("logbook-page")).toHaveTextContent(/No flights yet/);
  await fireEvent.press(screen.getByTestId("logbook-goal-set"));
  await write("", "30");
  await fireEvent.press(screen.getByTestId("logbook-goal-save"));
  await act(async () => {});
  expect(screen.getByTestId("logbook-goal-row")).toHaveTextContent(/0 of 30 flights/);
});

test("with its switch off the page has no goal", async () => {
  const view = viewOf(
    {
      owner: "1",
      total: 1,
      newestMs: null,
      read: 1,
      partial: false,
      flights: [],
      sites: {},
    },
    null,
    Date.UTC(2026, 6, 1),
  );
  await render(
    <LogbookPage
      visible
      view={view}
      units="km"
      onShown={() => {}}
      onExport={async () => "shared"}
      onClose={() => {}}
    />,
  );
  expect(screen.getByTestId("logbook-page")).toBeOnTheScreen();
  expect(screen.queryByText(/My goal for/)).toBeNull();
  expect(screen.queryByTestId("logbook-goal-set")).toBeNull();
});

test("switched off, the logbook is the same and the goal's file is never read", async () => {
  mockGoalOn = false;
  const runs = [flight(1), flight(2, {}, LAST_YEAR)];
  // The card and the page without any goal's file…
  await shown(runs);
  await openPage();
  const without = JSON.stringify(screen.toJSON());
  const label = screen.getByTestId("logbook-card").props.accessibilityLabel as string;
  await screen.unmount();
  forgetLogbook();

  // …and with one: the same, and the file is not even opened.
  phoneGoalShelf.save({
    [String(THIS_YEAR)]: { hours: 50, flights: 40 },
    [String(LAST_YEAR)]: { hours: 20 },
  });
  const load = jest.spyOn(phoneGoalShelf, "load");
  await shown(runs);
  await openPage();
  expect(load).not.toHaveBeenCalled();
  load.mockRestore();
  expect(JSON.stringify(screen.toJSON())).toBe(without);
  expect(screen.getByTestId("logbook-card").props.accessibilityLabel).toBe(label);
  expect(label).not.toMatch(/goal/i);
  expect(screen.queryByText(/My goal for|Set my goal for/)).toBeNull();
  expect(screen.queryByTestId("logbook-goal-row")).toBeNull();
  expect(
    screen.queryByTestId("logbook-card-goal", { includeHiddenElements: true }),
  ).toBeNull();
  expect(screen.getByTestId(`logbook-year-${LAST_YEAR}`)).not.toHaveTextContent(/ of /);
});
