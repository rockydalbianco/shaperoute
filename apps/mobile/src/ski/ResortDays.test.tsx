import weather from "@shaperoute/shared-types/fixtures/ski-resort-weather.json";
import { act, render, screen } from "@testing-library/react-native";

import { answers } from "../account/testing";
import { saveUnitsChoice } from "../units/units";
import { dayLabel, ResortDays } from "./ResortDays";

// The resort's next 7 days, on its page (TASK-549 part F2): a row a day at
// its base, from the same weather as its next 24 hours.

const API = "http://api";
const DAYS = weather.base.days;

async function shown(fetchFn: jest.Mock) {
  await render(
    <ResortDays resortId="6a0f3b1c" apiUrl={API} fetchFn={fetchFn} apiKey={null} />,
  );
  await act(async () => {});
}

beforeEach(() => saveUnitsChoice("km"));

test("«Today», then the days of the week", () => {
  expect(dayLabel(DAYS[0]!, 0)).toBe("Today");
  // 2026-11-07 was a Saturday.
  expect(dayLabel(DAYS[1]!, 1)).toBe("Sat");
});

test("a row a day, with its sky, temperatures and fresh snow", async () => {
  const fetchFn: jest.Mock = answers({ status: 200, body: weather });
  await shown(fetchFn);
  expect(fetchFn.mock.calls[0][0]).toBe(`${API}/ski-resorts/6a0f3b1c/weather`);
  expect(screen.getByRole("header", { name: "Next 7 days" })).toBeOnTheScreen();
  for (const day of DAYS) {
    expect(screen.getByTestId(`resort-day-${day.day}`)).toBeOnTheScreen();
  }
  const saturday = screen.getByTestId("resort-day-2026-11-07").props
    .accessibilityLabel as string;
  expect(saturday.startsWith("Sat, ")).toBe(true);
  expect(saturday).toContain("3° / −1°");
  expect(saturday).toContain("Fresh snow 2.1 cm");
  const today = screen.getByTestId("resort-day-2026-11-06").props
    .accessibilityLabel as string;
  expect(today.startsWith("Today, ")).toBe(true);
  expect(today).not.toContain("Fresh snow");
});

test("an API without the days, or no answer: nothing", async () => {
  const { days: _none, ...base } = weather.base;
  await shown(answers({ status: 200, body: { ...weather, base } }));
  expect(screen.queryByTestId("resort-days")).toBeNull();
  await shown(answers({ status: 503, body: {} }));
  expect(screen.queryByTestId("resort-days")).toBeNull();
});
