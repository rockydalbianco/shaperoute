import { shownTrend, TREND_DAILY, trendShows, weightTrend } from "./weightTrend";

test("the first weigh-in is the trend, and one alone does not show", () => {
  const one = [{ day: "2026-12-01", kg: 80 }];
  expect(weightTrend(one)).toEqual(one);
  expect(trendShows(one)).toBe(false);
  expect(shownTrend(one)).toEqual([]);
  expect(weightTrend([])).toEqual([]);
  expect(trendShows([])).toBe(false);
});

test("each day the trend comes 10 % of the way to the weight", () => {
  const trend = weightTrend([
    { day: "2026-12-01", kg: 80 },
    { day: "2026-12-02", kg: 81 },
    { day: "2026-12-03", kg: 80 },
  ]);
  expect(TREND_DAILY).toBe(0.1);
  expect(trend.map((point) => point.day)).toEqual([
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
  ]);
  expect(trend[0].kg).toBe(80);
  expect(trend[1].kg).toBeCloseTo(80.1);
  expect(trend[2].kg).toBeCloseTo(80.09);
});

test("a gap of weeks lets the new weight count for more", () => {
  const week = weightTrend([
    { day: "2026-12-01", kg: 80 },
    { day: "2026-12-08", kg: 82 },
  ]);
  // 1 − 0.9^7 = 0.5217…
  expect(week[1].kg).toBeCloseTo(80 + 2 * (1 - 0.9 ** 7));
  const months = weightTrend([
    { day: "2026-09-01", kg: 80 },
    { day: "2026-12-01", kg: 82 },
  ]);
  expect(months[1].kg).toBeGreaterThan(81.99);
  expect(months[1].kg).toBeLessThanOrEqual(82);
});

test("weigh-ins out of order are read oldest first", () => {
  const ordered = [
    { day: "2026-12-01", kg: 80 },
    { day: "2026-12-02", kg: 81 },
    { day: "2026-12-04", kg: 79.5 },
  ];
  const mixed = [ordered[2], ordered[0], ordered[1]];
  expect(weightTrend(mixed)).toEqual(weightTrend(ordered));
  expect(trendShows(mixed)).toBe(true);
});

test("two weigh-ins on the same day: the last one counts, once", () => {
  const twice = weightTrend([
    { day: "2026-12-01", kg: 80 },
    { day: "2026-12-02", kg: 90 },
    { day: "2026-12-02", kg: 81 },
  ]);
  expect(twice).toHaveLength(2);
  expect(twice[1].kg).toBeCloseTo(80.1);
  expect(
    trendShows([
      { day: "2026-12-01", kg: 80 },
      { day: "2026-12-02", kg: 81 },
      { day: "2026-12-02", kg: 81.2 },
    ]),
  ).toBe(false);
});

test("a change of clock is not a day more or less", () => {
  // Europe: 29 March and 25 October 2026.
  const spring = weightTrend([
    { day: "2026-03-28", kg: 80 },
    { day: "2026-03-30", kg: 81 },
  ]);
  expect(spring[1].kg).toBeCloseTo(80 + (1 - 0.9 ** 2));
  const autumn = weightTrend([
    { day: "2026-10-24", kg: 80 },
    { day: "2026-10-26", kg: 81 },
  ]);
  expect(autumn[1].kg).toBeCloseTo(80 + (1 - 0.9 ** 2));
});

test("it shows with 3 weigh-ins in the 14 days that end with the latest", () => {
  const three = [
    { day: "2026-12-01", kg: 80 },
    { day: "2026-12-08", kg: 80.4 },
    { day: "2026-12-14", kg: 79.9 },
  ];
  expect(trendShows(three)).toBe(true);
  expect(shownTrend(three)).toHaveLength(3);
  // The first is 15 days before the latest: out.
  const late = [three[0], three[1], { day: "2026-12-15", kg: 79.9 }];
  expect(trendShows(late)).toBe(false);
  // Every two weeks, as MuW asks at first: never.
  const fortnightly = [
    { day: "2026-10-20", kg: 81 },
    { day: "2026-11-03", kg: 80.6 },
    { day: "2026-11-17", kg: 80.1 },
    { day: "2026-12-01", kg: 79.8 },
  ];
  expect(trendShows(fortnightly)).toBe(false);
  // Older weigh-ins still count in the trend once it shows.
  const busy = [
    ...fortnightly,
    { day: "2026-12-05", kg: 80.2 },
    { day: "2026-12-09", kg: 79.6 },
  ];
  expect(shownTrend(busy)).toHaveLength(6);
});
