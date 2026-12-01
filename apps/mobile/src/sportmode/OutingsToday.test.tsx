import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { OutingsToday } from "./OutingsToday";
import { Doors, outingOn, outingsApi } from "./testing";

// «Today» of the «Outings» mode (TASK-526 part A, the sketch the user
// approved on 2026-11-29): «Record your outing», the last outing, this week.

/** Tue 1 Dec 2026: the week began on Monday the 30th. */
const TODAY = new Date(2026, 11, 1);
const MONDAY = new Date(2026, 10, 30);

const PUNTA_ROSSA = outingOn("a1", TODAY, {
  duration_s: 13_200,
  climb_m: 1_240,
  top_m: 2_861.4,
  title: "Punta Rossa",
});
const MONDAY_OUT = outingOn("a2", MONDAY, { climb_m: 770 });
const LAST_WEEK = outingOn("a3", new Date(2026, 10, 27), { climb_m: 1_500 });

async function shown(
  fetchFn: jest.Mock,
  { signedIn = true, activity = "ski_touring" as const, onRecord = jest.fn() } = {},
) {
  await render(
    <Doors signedIn={signedIn}>
      <OutingsToday
        activity={activity}
        onRecord={onRecord}
        today={TODAY}
        fetchFn={fetchFn}
      />
    </Doors>,
  );
  await act(async () => {});
}

test("signed out, «Record your outing» alone", async () => {
  const fetchFn = outingsApi([PUNTA_ROSSA]);
  await shown(fetchFn, { signedIn: false });
  expect(screen.getByRole("header", { name: "Today" })).toBeOnTheScreen();
  expect(screen.getByText("Record your outing")).toBeOnTheScreen();
  expect(screen.queryByTestId("outings-last")).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("«Record your outing» starts the recording", async () => {
  const onRecord = jest.fn();
  await shown(outingsApi([]), { onRecord });
  await fireEvent.press(screen.getByRole("button", { name: "Record your outing" }));
  expect(onRecord).toHaveBeenCalledTimes(1);
});

test("the last year is asked for the sport, a day more at the end", async () => {
  const fetchFn = outingsApi([]);
  await shown(fetchFn);
  expect(fetchFn.mock.calls[0][0]).toBe(
    "http://api/me/sport-outings?activity=ski_touring&from=2025-12-02&to=2026-12-02",
  );
});

test("without an outing, no card", async () => {
  await shown(outingsApi([]));
  expect(screen.queryByTestId("outings-last")).toBeNull();
  expect(screen.queryByTestId("outings-week")).toBeNull();
});

test("up a mountain, the last outing's time, climb and top", async () => {
  await shown(outingsApi([PUNTA_ROSSA, MONDAY_OUT, LAST_WEEK]));
  expect(screen.getByText("Last outing")).toBeOnTheScreen();
  expect(screen.getByText("Tue 1 Dec 2026 · Punta Rossa")).toBeOnTheScreen();
  expect(screen.getByLabelText("Time: 3 h 40 min")).toBeOnTheScreen();
  expect(screen.getByLabelText("Elev. gain: +1,240 m")).toBeOnTheScreen();
  expect(screen.getByLabelText("Max altitude: 2,861 m")).toBeOnTheScreen();
});

test("this week counts from Monday, a bar a day out", async () => {
  await shown(outingsApi([PUNTA_ROSSA, MONDAY_OUT, LAST_WEEK]));
  expect(screen.getByTestId("outings-week-line")).toHaveTextContent(
    "2 outings · +2,010 m",
  );
  expect(screen.getByTestId("outings-week-bar-0")).toBeOnTheScreen();
  expect(screen.getByTestId("outings-week-bar-1")).toBeOnTheScreen();
  expect(screen.queryByTestId("outings-week-bar-2")).toBeNull();
  expect(screen.getByLabelText("This week, 2 outings · +2,010 m")).toBeOnTheScreen();
});

test("a climb the API did not know is left out", async () => {
  await shown(
    outingsApi([{ ...PUNTA_ROSSA, climb_m: null, top_m: null, title: null }]),
  );
  expect(screen.getByText("Tue 1 Dec 2026")).toBeOnTheScreen();
  expect(screen.queryByLabelText(/Elev\. gain/)).toBeNull();
  expect(screen.queryByLabelText(/Max altitude/)).toBeNull();
});

test("on cross-country skis, the distance and the pace", async () => {
  const lap = outingOn("x1", TODAY, {
    distance_m: 18_400,
    duration_s: 5_520,
    place: "Ceresole",
  });
  await shown(outingsApi([lap], "xc_skiing"), { activity: "xc_skiing" as never });
  expect(screen.getByText("Tue 1 Dec 2026 · Ceresole")).toBeOnTheScreen();
  expect(screen.getByLabelText("Distance: 18.40 km")).toBeOnTheScreen();
  expect(screen.getByLabelText("Pace: 5:00 /km")).toBeOnTheScreen();
  expect(screen.getByTestId("outings-week-line")).toHaveTextContent(
    "1 outing · 18.40 km",
  );
});
