import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { OutingsPage } from "./OutingsPage";
import { Doors, outingOn, outingsApi } from "./testing";

// «Outings», the page of the sport in the «Outings» mode (TASK-526 part A,
// the sketch the user approved on 2026-11-29): the season, the month, the
// records and every outing, each opening its outing.

const TODAY = new Date(2026, 11, 14);

const PUNTA_ROSSA = outingOn("a1", new Date(2026, 11, 12), {
  duration_s: 13_200,
  climb_m: 1_240,
  top_m: 2_861.4,
  title: "Punta Rossa",
});
const LONG_DAY = outingOn("a2", new Date(2026, 11, 3), {
  duration_s: 21_000,
  climb_m: 1_100,
  top_m: 3_170,
  place: "Ceresole Reale",
});
const NOVEMBER = outingOn("a3", new Date(2026, 10, 20), {
  duration_s: 9_000,
  climb_m: 1_620,
  top_m: 2_500,
});
const SEASON = [PUNTA_ROSSA, LONG_DAY, NOVEMBER];

async function shown(
  fetchFn: jest.Mock,
  { signedIn = true, activity = "ski_touring" as const, open = jest.fn() } = {},
) {
  await render(
    <Doors signedIn={signedIn} open={open}>
      <OutingsPage activity={activity} today={TODAY} fetchFn={fetchFn} />
    </Doors>,
  );
  await act(async () => {});
}

test("signed out, a line to log in and nothing asked", async () => {
  const fetchFn = outingsApi(SEASON);
  await shown(fetchFn, { signedIn: false });
  expect(screen.getByRole("header", { name: "Outings" })).toBeOnTheScreen();
  expect(screen.getByText("Log in to count your activities.")).toBeOnTheScreen();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("the season of the snow is asked from July to June", async () => {
  const fetchFn = outingsApi([]);
  await shown(fetchFn);
  expect(fetchFn.mock.calls[0][0]).toBe(
    "http://api/me/sport-outings?activity=ski_touring&from=2026-07-01&to=2027-06-30",
  );
});

test("mountaineering's season is the calendar year", async () => {
  const fetchFn = outingsApi([], "alpinism");
  await shown(fetchFn, { activity: "alpinism" as never });
  expect(fetchFn.mock.calls[0][0]).toBe(
    "http://api/me/sport-outings?activity=alpinism&from=2026-01-01&to=2026-12-31",
  );
  expect(screen.getByText("Season 2026")).toBeOnTheScreen();
});

test("a season without an outing says so", async () => {
  await shown(outingsApi([]));
  expect(screen.getByText("No outings yet.")).toBeOnTheScreen();
  expect(screen.queryByTestId("outings-all")).toBeNull();
});

test("the season's outings, climb and time", async () => {
  await shown(outingsApi(SEASON));
  expect(screen.getByText("Season 2026/27")).toBeOnTheScreen();
  expect(screen.getByLabelText("Outings: 3")).toBeOnTheScreen();
  expect(screen.getByLabelText("Elev. gain: +3,960 m")).toBeOnTheScreen();
  expect(screen.getByLabelText("Time: 12 h 00 min")).toBeOnTheScreen();
});

test("this month, its days out and how many", async () => {
  await shown(outingsApi(SEASON));
  expect(screen.getByLabelText("Dec 2026, 2 outings · +2,340 m")).toBeOnTheScreen();
  expect(screen.getByTestId("outing-day-3")).toBeOnTheScreen();
  expect(screen.getByTestId("outing-day-12")).toBeOnTheScreen();
  expect(screen.queryByTestId("outing-day-20")).toBeNull();
});

test("up a mountain, the most climb, the highest top, the longest outing", async () => {
  const open = jest.fn();
  await shown(outingsApi(SEASON), { open });
  expect(screen.getByText("Your best")).toBeOnTheScreen();
  expect(
    screen.getByRole("button", { name: /^Most climb, .*, \+1,620 m$/ }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole("button", { name: /^Highest top, .*, 3,170 m$/ }),
  ).toBeOnTheScreen();
  await fireEvent.press(
    screen.getByRole("button", { name: /^Longest outing, .*, 5 h 50 min$/ }),
  );
  expect(open).toHaveBeenCalledWith({ id: "a2" });
});

test("every outing, the latest first, by its name or its day", async () => {
  const open = jest.fn();
  await shown(outingsApi(SEASON), { open });
  expect(screen.getByText("All outings")).toBeOnTheScreen();
  const rows = ["a1", "a2", "a3"].map((id) => screen.getByTestId(`outings-row-${id}`));
  expect(rows[0]).toHaveTextContent(/Punta Rossa.*\+1,240 m/);
  expect(rows[1]).toHaveTextContent(/Ceresole Reale.*\+1,100 m/);
  expect(rows[2]).toHaveTextContent(/Fri 20 Nov 2026.*\+1,620 m/);
  await fireEvent.press(rows[0]);
  expect(open).toHaveBeenCalledWith({ id: "a1" });
});

test("on cross-country skis, kilometres, the farthest and the longest", async () => {
  const outings = [
    outingOn("x1", new Date(2026, 11, 10), { distance_m: 21_000, duration_s: 6_000 }),
    outingOn("x2", new Date(2026, 11, 5), { distance_m: 15_000, duration_s: 7_200 }),
  ];
  await shown(outingsApi(outings, "xc_skiing"), { activity: "xc_skiing" as never });
  expect(screen.getByLabelText("Distance: 36.00 km")).toBeOnTheScreen();
  expect(
    screen.getByRole("button", { name: /^Farthest, .*, 21\.00 km$/ }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole("button", { name: /^Longest outing, .*, 2 h 00 min$/ }),
  ).toBeOnTheScreen();
  expect(screen.queryByText("Most climb")).toBeNull();
});
