import water from "@shaperoute/shared-types/fixtures/water-outings.json";
import type { SportOuting } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { OutingsToday } from "../sportmode/OutingsToday";
import { Doors, outingOn, outingsApi } from "../sportmode/testing";

// «Today» of the four sports on the water (TASK-533 part C, the sketch the
// user approved on 2026-12-02): «Record your outing», the last outing, this
// month, «Your best». OutingsToday, the page App.tsx gives the «Outings»
// mode, shows it for the four.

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

async function shown(
  fetchFn: jest.Mock,
  {
    signedIn = true,
    activity = "windsurfing" as "windsurfing" | "sailing" | "surfing",
    onRecord = jest.fn(),
    open = jest.fn(),
  } = {},
) {
  await render(
    <Doors signedIn={signedIn} open={open}>
      <OutingsToday
        activity={activity}
        onRecord={onRecord}
        today={TODAY}
        fetchFn={fetchFn}
      />
    </Doors>,
  );
  await act(async () => {
    await Promise.resolve();
  });
}

test("a windsurf: the last outing, this month, the bests in knots", async () => {
  const fetchFn = outingsApi([TORBOLE, OCTOBER], "windsurfing");
  const open = jest.fn();
  await shown(fetchFn, { open });
  expect(screen.getByTestId("water-today")).toBeTruthy();
  expect(screen.queryByTestId("outings-today")).toBeNull();
  // The last year to tomorrow, as the other sports' «Today».
  expect(fetchFn.mock.calls[0][0]).toContain("activity=windsurfing");
  expect(fetchFn.mock.calls[0][0]).toContain("from=2025-12-05&to=2026-12-05");
  const last = screen.getByTestId("water-last");
  expect(last).toHaveTextContent(/Torbole/);
  expect(last).toHaveTextContent(/27\.4 kn/);
  expect(last).toHaveTextContent(/18\.60 km/);
  expect(screen.getByTestId("water-month-count")).toHaveTextContent("1 outing");
  expect(screen.getByTestId("water-month-line")).toHaveTextContent(
    "18.60 km · 1 h 42 min",
  );
  expect(screen.getByTestId("water-best-topSpeed")).toHaveTextContent(/29\.1 kn/);
  expect(screen.getByTestId("water-best-longest")).toHaveTextContent(/1 h 42 min/);
  await fireEvent.press(screen.getByTestId("water-best-topSpeed"));
  expect(open).toHaveBeenCalledWith({ id: "w2" });
});

test("a boat's distance in nautical miles", async () => {
  await shown(outingsApi([TORBOLE], "sailing"), { activity: "sailing" });
  expect(screen.getByTestId("water-last")).toHaveTextContent(/10\.04 NM/);
  expect(screen.getByTestId("water-month-line")).toHaveTextContent(/10\.04 NM/);
});

test("a surf session: waves, the longest, the top speed in km/h", async () => {
  const outings = water.outings as SportOuting[];
  await shown(outingsApi(outings, "surfing"), { activity: "surfing" });
  const last = screen.getByTestId("water-last");
  expect(last).toHaveTextContent(/Hossegor/);
  expect(last).toHaveTextContent(/Waves/);
  expect(last).toHaveTextContent(/124 m/);
  expect(last).toHaveTextContent(/23\.5 km\/h/);
  expect(screen.getByTestId("water-best-waves")).toHaveTextContent(/Most waves/);
  expect(screen.getByTestId("water-best-longestWave")).toHaveTextContent(/124 m/);
});

test("an outing saved before the figures shows what it has", async () => {
  const before = out("b1", new Date(2026, 11, 2), { distance_m: 5_000 });
  await shown(outingsApi([before], "surfing"), { activity: "surfing" });
  const last = screen.getByTestId("water-last");
  expect(last).not.toHaveTextContent(/Top speed/);
  expect(last).not.toHaveTextContent(/Waves/);
  expect(last).toHaveTextContent(/Time/);
  // Only the longest outing has a holder.
  expect(screen.queryByTestId("water-best-waves")).toBeNull();
  expect(screen.getByTestId("water-best-longest")).toBeTruthy();
});

test("signed out, the button alone", async () => {
  const onRecord = jest.fn();
  await shown(outingsApi([TORBOLE]), { signedIn: false, onRecord });
  expect(screen.queryByTestId("water-last")).toBeNull();
  await fireEvent.press(screen.getByTestId("outings-record"));
  expect(onRecord).toHaveBeenCalledTimes(1);
});

test("without outings, no card", async () => {
  await shown(outingsApi([]));
  expect(screen.getByTestId("outings-record")).toBeTruthy();
  expect(screen.queryByTestId("water-month")).toBeNull();
});
