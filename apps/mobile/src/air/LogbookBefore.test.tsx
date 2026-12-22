/**
 * The flights before MuW in the logbook (TASK-645 part B, the user's answers
 * and texts of 2026-12-22): «Before MuW» at the bottom of the page, its
 * sheet with flights, hours and minutes, «In total» with «incl. … before
 * MuW», the CSV's first line. Both switches are on here only, as if turned
 * on.
 */
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Gear, LatLon, Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import type { Activity } from "../api/activities";
import { forgetMyGear } from "../gear/gearStore";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { Logbook } from "./LogbookCard";
import { LOGBOOK_BEFORE_FILE } from "./logbookBefore";
import { forgetLogbook } from "./logbookData";
import { logbookText } from "./logbookExport";
import { LogbookPage } from "./LogbookPage";
import { beforeLine } from "./LogbookSums";
import { viewOf } from "./useLogbook";

jest.mock("./logbookSwitch", () => ({ LOGBOOK_ON: true }));
jest.mock("./logbookBeforeSwitch", () => ({ BEFORE_MUW_ON: true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const AVENA: LatLon = [46.0222, 11.7975];
const THIS_YEAR = new Date().getFullYear();
const HOUR = 3600;

function flight(i: number, over: Partial<Activity> = {}): Activity {
  return {
    id: `f${String(i).padStart(15, "0")}`,
    started_at: new Date(THIS_YEAR, 5, 1 + i, 10).toISOString(),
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

function fakeApi(runs: Activity[], gear: Gear[] = []) {
  return jest.fn(async (url: string) => {
    if (url.includes("/me/activities")) {
      return Response.json({ activities: runs, next: null, total: runs.length });
    }
    if (url.includes("/me/gear")) {
      return Response.json({ gear });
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

async function write(flights: string, hours: string, minutes: string) {
  await fireEvent.changeText(screen.getByTestId("logbook-before-flights"), flights);
  await fireEvent.changeText(screen.getByTestId("logbook-before-hours"), hours);
  await fireEvent.changeText(screen.getByTestId("logbook-before-minutes"), minutes);
}

function keptFile(): string | undefined {
  return [...files.entries()].find(([name]) =>
    name.includes(LOGBOOK_BEFORE_FILE.replace(".json", "")),
  )?.[1];
}

beforeEach(() => {
  files.clear();
  forgetLogbook();
  forgetMyGear();
});

test("written once, counted only in «In total», always said", async () => {
  await shown([flight(1), flight(2)]);
  await openPage();
  expect(screen.queryByTestId("logbook-page-before-line")).toBeNull();
  await fireEvent.press(screen.getByTestId("logbook-before-add"));
  expect(screen.getByTestId("logbook-before-sheet")).toBeOnTheScreen();
  expect(screen.queryByTestId("logbook-before-remove")).toBeNull();
  await write("340", "212", "0");
  await fireEvent.press(screen.getByTestId("logbook-before-save"));
  await act(async () => {});

  expect(screen.getByTestId("logbook-before-row")).toHaveTextContent(
    /340 flights · 212 h 00 min.*Edit/,
  );
  expect(screen.getByTestId("logbook-page-total")).toHaveTextContent(
    /In total.*342 flights.*214 h 00 min.*20\.0 km/,
  );
  expect(screen.getByTestId("logbook-page-year")).toHaveTextContent(
    /This year.*2 flights.*2 h 00 min/,
  );
  expect(screen.getByTestId(`logbook-year-${THIS_YEAR}`)).toHaveTextContent(
    /2 flights · 2 h 00 min/,
  );
  expect(screen.getByTestId("logbook-page-before-line")).toHaveTextContent(
    "incl. 340 flights · 212 h 00 min before MuW",
  );
  expect(
    screen.getAllByText("Written by you. Kept on this phone only.").length,
  ).toBeGreaterThan(0);
  expect(JSON.parse(keptFile() ?? "null")).toEqual({
    flights: 340,
    durationS: 212 * HOUR,
  });

  await fireEvent.press(screen.getByTestId("logbook-close"));
  expect(
    screen.getByTestId("logbook-before-line", { includeHiddenElements: true }),
  ).toHaveTextContent("incl. 340 flights · 212 h 00 min before MuW");
  expect(screen.getByTestId("logbook-card").props.accessibilityLabel).toMatch(
    /342 flights.*incl\. 340 flights/,
  );
});

test("read back the next time, edited and removed", async () => {
  await shown([flight(1)]);
  await openPage();
  await fireEvent.press(screen.getByTestId("logbook-before-add"));
  await write("12", "8", "30");
  await fireEvent.press(screen.getByTestId("logbook-before-save"));
  await act(async () => {});
  await screen.unmount();
  forgetLogbook();

  await shown([flight(1)]);
  expect(
    screen.getByTestId("logbook-total", { includeHiddenElements: true }),
  ).toHaveTextContent(/13 flights.*9 h 30 min/);
  await openPage();
  await fireEvent.press(screen.getByTestId("logbook-before-edit"));
  expect(screen.getByTestId("logbook-before-flights").props.value).toBe("12");
  expect(screen.getByTestId("logbook-before-hours").props.value).toBe("8");
  expect(screen.getByTestId("logbook-before-minutes").props.value).toBe("30");
  await fireEvent.press(screen.getByTestId("logbook-before-remove"));
  await act(async () => {});
  expect(screen.getByTestId("logbook-before-add")).toBeOnTheScreen();
  expect(screen.queryByTestId("logbook-page-before-line")).toBeNull();
  expect(screen.getByTestId("logbook-page-total")).toHaveTextContent(
    /1 flight.*1 h 00 min/,
  );
  expect(keptFile()).toBeUndefined();
});

test("a field that is not a whole number within its bound is not saved", async () => {
  await shown([flight(1)]);
  await openPage();
  await fireEvent.press(screen.getByTestId("logbook-before-add"));
  await write("3", "2", "75");
  const save = screen.getByTestId("logbook-before-save");
  expect(save).toBeDisabled();
  await fireEvent.press(save);
  expect(keptFile()).toBeUndefined();
  await write("3", "2", "15");
  expect(screen.getByTestId("logbook-before-save")).toBeEnabled();
});

test("only flights before MuW: the logbook is not empty, the years are", async () => {
  await shown([flight(1, { activity: "running" })]);
  expect(screen.getByTestId("logbook-card")).toHaveTextContent(/No flights yet/);
  await openPage();
  await fireEvent.press(screen.getByTestId("logbook-before-add"));
  await write("", "5", "0");
  await fireEvent.press(screen.getByTestId("logbook-before-save"));
  await act(async () => {});
  expect(screen.getByTestId("logbook-page-total")).toHaveTextContent(
    /0 flights.*5 h 00 min/,
  );
  expect(screen.queryByText("By year")).toBeNull();
  expect(screen.getByTestId("logbook-export")).toBeOnTheScreen();
});

test("with its switch off the page has no «Before MuW»", async () => {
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
  expect(screen.queryByText("Before MuW")).toBeNull();
  expect(screen.queryByTestId("logbook-before-add")).toBeNull();
});

test("the wings' «No wing» stays MuW's own flights", () => {
  const store = {
    owner: "1",
    total: 1,
    newestMs: null,
    read: 1,
    partial: false,
    flights: [
      {
        key: "a",
        startMs: Date.UTC(2026, 5, 1),
        durationS: HOUR,
        distanceM: 1000,
        start: AVENA,
        place: null,
      },
    ],
    sites: {},
  };
  const view = viewOf(store, [], Date.UTC(2026, 6, 1), undefined, {
    flights: 10,
    durationS: 10 * HOUR,
  });
  expect(view.total).toEqual({ flights: 11, durationS: 11 * HOUR, distanceM: 1000 });
  expect(view.wings?.noWing).toEqual({ flights: 1, durationS: HOUR, distanceM: 1000 });
  expect(view.thisYear.flights).toBe(1);
  expect(beforeLine({ flights: 1, durationS: 1800 })).toBe(
    "incl. 1 flight · 30 min before MuW",
  );
});

test("the CSV: a «Before MuW» line before the flights, only with one", () => {
  const lines = (text: string) => text.replace("﻿", "").split("\r\n");
  const before = logbookText([], "km", "en", { flights: 340, durationS: 212 * HOUR });
  expect(lines(before)[1]).toBe("Before MuW,,212:00,,340 flights,,");
  const none = logbookText([], "km", "en", null);
  expect(lines(none)).toHaveLength(2);
  expect(lines(none)[1]).toBe("");
});
