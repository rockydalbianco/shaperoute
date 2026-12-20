import activity from "@shaperoute/shared-types/fixtures/activity.json";
import water from "@shaperoute/shared-types/fixtures/water-outings.json";
import type { SportOuting } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { OutingsToday } from "../sportmode/OutingsToday";
import { Doors, outingOn, outingsApi } from "../sportmode/testing";
import { resetWaterLayouts } from "./waterTodayLayout";

// «Today» of the four sports on the water (TASK-533 part C; part C3 the
// sketch the user approved on 2026-12-05): «Record your outing», the season,
// the last outing with its track and coloured tiles, the two charts, «Your
// best», and «Customize». OutingsToday, the page App.tsx gives the
// «Outings» mode, shows it for the four.

/** Fri 4 Dec 2026. */
const TODAY = new Date(2026, 11, 4);
const out = (id: string, day: Date, fields: Partial<SportOuting> = {}) =>
  outingOn(id, day, { climb_m: null, top_m: null, ...fields });

const TORBOLE = out("w1", new Date(2026, 11, 3), {
  distance_m: 18_600,
  duration_s: 6_120,
  top_speed_mps: 14.1,
  place: "Torbole",
});
const OCTOBER = out("w2", new Date(2026, 9, 12), {
  distance_m: 12_000,
  duration_s: 3_600,
  top_speed_mps: 14.97,
});

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
/** The charts and the track drawn only once their box is measured. */
const HIDDEN = { includeHiddenElements: true };

async function laidOut(testID: string, width = 300) {
  await act(async () => {
    fireEvent(screen.getByTestId(testID, HIDDEN), "layout", {
      nativeEvent: { layout: { x: 0, y: 0, width, height: 90 } },
    });
    await Promise.resolve();
  });
}

beforeEach(() => resetWaterLayouts());

async function shown(
  fetchFn: jest.Mock,
  {
    signedIn = true,
    activity: sport = "windsurfing" as "windsurfing" | "sailing" | "surfing",
    onRecord = jest.fn(),
    open = jest.fn(),
  } = {},
) {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <Doors signedIn={signedIn} open={open}>
        <OutingsToday
          activity={sport}
          onRecord={onRecord}
          today={TODAY}
          fetchFn={fetchFn}
        />
      </Doors>
    </SafeAreaProvider>,
  );
  await act(async () => {
    await Promise.resolve();
  });
}

/** Every card's testID, in the page's order. */
function cardOrder(): string[] {
  const ids = [
    "water-season",
    "water-last",
    "water-months",
    "water-per-outing",
    "water-bests",
  ];
  const page = screen.getByTestId("water-today");
  const found: string[] = [];
  const walk = (node: { props?: { testID?: string }; children?: unknown[] }) => {
    const id = node.props?.testID;
    if (id !== undefined && ids.includes(id) && !found.includes(id)) {
      found.push(id);
    }
    for (const child of node.children ?? []) {
      if (typeof child === "object" && child !== null) {
        walk(child as typeof node);
      }
    }
  };
  walk(page as unknown as Parameters<typeof walk>[0]);
  return found;
}

test("a windsurf: the season, the last outing's tiles, the bests in knots", async () => {
  const fetchFn = outingsApi([TORBOLE, OCTOBER], "windsurfing");
  const open = jest.fn();
  await shown(fetchFn, { open });
  expect(screen.getByTestId("water-today")).toBeTruthy();
  expect(screen.queryByTestId("outings-today")).toBeNull();
  // The last year to tomorrow, as the other sports' «Today».
  expect(fetchFn.mock.calls[0][0]).toContain("activity=windsurfing");
  expect(fetchFn.mock.calls[0][0]).toContain("from=2025-12-05&to=2026-12-05");
  expect(screen.getByTestId("water-season")).toHaveTextContent(/Season 2026/);
  expect(screen.getByTestId("water-season-count")).toHaveTextContent("2 outings");
  expect(screen.getByTestId("water-season-hours")).toHaveTextContent("2 h 42 min");
  expect(screen.getByTestId("water-season-second")).toHaveTextContent("30.60 km");
  const last = screen.getByTestId("water-last");
  expect(last).toHaveTextContent(/Torbole/);
  expect(screen.getByTestId("water-tile-topSpeed")).toHaveTextContent(/27\.4 kn/);
  expect(screen.getByTestId("water-tile-distance")).toHaveTextContent(/18\.60 km/);
  expect(screen.getByTestId("water-tile-time")).toHaveTextContent(/1 h 42 min/);
  expect(screen.getByTestId("water-tile-avgSpeed")).toHaveTextContent(/kn/);
  expect(screen.getByTestId("water-per-outing")).toHaveTextContent(
    /Top speed per outing/,
  );
  await laidOut("water-per-outing-plot");
  expect(screen.getByTestId("water-per-outing-best-value", HIDDEN)).toHaveTextContent(
    "29.1 kn",
  );
  expect(screen.getByTestId("water-best-topSpeed")).toHaveTextContent(/29\.1 kn/);
  expect(screen.getByTestId("water-best-longest")).toHaveTextContent(/1 h 42 min/);
  await fireEvent.press(screen.getByTestId("water-best-topSpeed"));
  expect(open).toHaveBeenCalledWith({ id: "w2" });
  expect(cardOrder()).toEqual([
    "water-season",
    "water-last",
    "water-months",
    "water-per-outing",
    "water-bests",
  ]);
});

test("the hours by month: this month's bar in colour, the months to come empty", async () => {
  await shown(outingsApi([TORBOLE, OCTOBER], "windsurfing"));
  const months = screen.getByTestId("water-months");
  expect(months.props.accessibilityLabel).toMatch(/Hours in the water by month, 2026/);
  expect(screen.getByTestId("water-month-bar-11")).toHaveStyle({ height: 72 });
  expect(screen.getByTestId("water-month-bar-9")).toHaveStyle({
    height: (3_600 / 6_120) * 72,
  });
  expect(screen.getByTestId("water-month-bar-0")).toHaveStyle({ height: 2 });
});

test("a boat's distance in nautical miles", async () => {
  await shown(outingsApi([TORBOLE], "sailing"), { activity: "sailing" });
  expect(screen.getByTestId("water-tile-distance")).toHaveTextContent(/10\.04 NM/);
  expect(screen.getByTestId("water-season-second")).toHaveTextContent("10.04 NM");
  // One outing: no line to draw.
  expect(screen.queryByTestId("water-per-outing")).toBeNull();
});

test("a surf session: waves, the longest, the top speed in km/h", async () => {
  const outings = water.outings as SportOuting[];
  await shown(outingsApi(outings, "surfing"), { activity: "surfing" });
  expect(screen.getByTestId("water-last")).toHaveTextContent(/Hossegor/);
  expect(screen.getByTestId("water-tile-waves")).toHaveTextContent(/6.*Waves/);
  expect(screen.getByTestId("water-tile-longestWave")).toHaveTextContent(/124 m/);
  expect(screen.getByTestId("water-tile-topSpeed")).toHaveTextContent(/23\.5 km\/h/);
  expect(screen.getByTestId("water-season")).toHaveTextContent(/Waves caught/);
  expect(screen.getByTestId("water-season-second")).toHaveTextContent("6");
  expect(screen.getByTestId("water-best-waves")).toHaveTextContent(/Most waves/);
  expect(screen.getByTestId("water-best-longestWave")).toHaveTextContent(/124 m/);
});

test("an outing saved before the figures says «–» where it knows nothing", async () => {
  const before = out("b1", new Date(2026, 11, 2), { distance_m: 5_000 });
  await shown(outingsApi([before], "surfing"), { activity: "surfing" });
  expect(screen.getByTestId("water-tile-waves")).toHaveTextContent(/–/);
  expect(screen.getByTestId("water-tile-topSpeed")).toHaveTextContent(/–/);
  expect(screen.getByTestId("water-tile-time")).toHaveTextContent(/1 h 00 min/);
  // Only the longest outing has a holder.
  expect(screen.queryByTestId("water-best-waves")).toBeNull();
  expect(screen.getByTestId("water-best-longest")).toBeTruthy();
});

test("the last outing's track, small, once the API gives it", async () => {
  const fetchFn = jest.fn(async (url: string) => {
    if (url.includes("/me/sport-outings")) {
      return Response.json(
        {
          activity: "windsurfing",
          from: "2025-12-05",
          to: "2026-12-05",
          outings: [TORBOLE],
        },
        { status: 200 },
      );
    }
    if (url.includes("/me/activities/w1")) {
      return Response.json(activity, { status: 200 });
    }
    throw new Error(`Not asked here: ${url}`);
  });
  await shown(fetchFn);
  await laidOut("water-last-box");
  expect(
    fetchFn.mock.calls.some(([url]) => String(url).includes("/me/activities/w1")),
  ).toBe(true);
  expect(screen.getByTestId("water-last-track")).toBeTruthy();
});

test("«Customize» hides a card and moves another, at once", async () => {
  await shown(outingsApi([TORBOLE, OCTOBER], "windsurfing"));
  await fireEvent.press(screen.getByTestId("water-customize"));
  const editor = screen.getByTestId("water-editor");
  expect(editor).toHaveTextContent(/Customize/);
  await fireEvent(
    within(editor).getByTestId("water-editor-show-months"),
    "valueChange",
    false,
  );
  await fireEvent.press(within(editor).getByTestId("water-editor-up-bests"));
  expect(cardOrder()).toEqual([
    "water-season",
    "water-last",
    "water-bests",
    "water-per-outing",
  ]);
  // The first card, the wind (part D2), cannot go up.
  expect(within(editor).getByTestId("water-editor-up-wind")).toBeDisabled();
  expect(within(editor).getByTestId("water-editor-up-season")).not.toBeDisabled();
  await fireEvent.press(within(editor).getByTestId("water-editor-reset"));
  expect(cardOrder()).toHaveLength(5);
});

test("a long press on a tile chooses its number; a sailing layout is its own", async () => {
  await shown(outingsApi([TORBOLE, OCTOBER], "windsurfing"));
  await fireEvent(screen.getByTestId("water-tile-avgSpeed"), "longPress");
  const chooser = screen.getByTestId("water-tile-chooser");
  // No waves on a windsurf.
  expect(within(chooser).queryByTestId("water-tile-choice-waves")).toBeNull();
  await fireEvent.press(within(chooser).getByTestId("water-tile-choice-topSpeed"));
  // The top speed was already there: the two swap.
  expect(screen.getByTestId("water-last")).toHaveTextContent(/Avg speed/);
  const tiles = within(screen.getByTestId("water-last"))
    .getAllByTestId(/^water-tile-/)
    .map((tile) => tile.props.testID);
  expect(tiles).toEqual([
    "water-tile-avgSpeed",
    "water-tile-distance",
    "water-tile-time",
    "water-tile-topSpeed",
  ]);
});

test("signed out, the button and the wind alone", async () => {
  const onRecord = jest.fn();
  await shown(outingsApi([TORBOLE]), { signedIn: false, onRecord });
  expect(screen.getByTestId("surface-wind-card")).toBeTruthy();
  expect(screen.queryByTestId("water-last")).toBeNull();
  expect(screen.queryByTestId("water-customize")).toBeNull();
  await fireEvent.press(screen.getByTestId("outings-record"));
  expect(onRecord).toHaveBeenCalledTimes(1);
});

test("without outings, no card but the wind (part D2)", async () => {
  await shown(outingsApi([]));
  expect(screen.getByTestId("outings-record")).toBeTruthy();
  expect(screen.getByTestId("surface-wind-card")).toBeTruthy();
  expect(screen.queryByTestId("water-season")).toBeNull();
  expect(screen.queryByTestId("water-customize")).toBeNull();
});
