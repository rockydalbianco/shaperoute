import list from "@shaperoute/shared-types/fixtures/golf-round-list.json";
import type { GolfRoundList, GolfRoundRow } from "@shaperoute/shared-types/src/golf";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { Doors } from "../sportmode/testing";
import { color } from "../theme/tokens";
import { GolfPage } from "./GolfPage";
import { GolfToday } from "./GolfToday";
import { golfYearOf } from "./useGolfRounds";

// «Today» and «Rounds» of the golf mode (TASK-552 part C4): the last round
// with its strokes and score against the par, the week, the year's totals
// (the calendar year), «Best round» and «Average to par», and the rounds,
// each opening its activity.

const TODAY = new Date(2026, 9, 14, 12);
// The example's two rounds, on the phone's own days (any time zone):
// Tuesday 13 October, its round never sent, and Sunday 4 October.
const at = (day: number) => new Date(2026, 9, day, 10).toISOString();
const [BARE, PLAYED] = (list.rounds as GolfRoundRow[]).map((round, i) => ({
  ...round,
  started_at: at(i === 0 ? 13 : 4),
}));
const YEAR: GolfRoundList = { ...(list as GolfRoundList), rounds: [BARE, PLAYED] };

/** An API that answers GET /me/golf-rounds with `year`. */
function golfApi(year: GolfRoundList | null = YEAR): jest.Mock {
  return jest.fn(async (url: string) => {
    if (url.includes("/me/golf-rounds?")) {
      return year === null
        ? Response.json(
            { error: { code: "http_error", message: "Not Found" } },
            { status: 404 },
          )
        : Response.json(year, { status: 200 });
    }
    throw new Error(`Not asked here: ${url}`);
  });
}

async function today(fetchFn: jest.Mock, signedIn = true, onRecord = jest.fn()) {
  await render(
    <Doors signedIn={signedIn}>
      <GolfToday onRecord={onRecord} today={TODAY} fetchFn={fetchFn} />
    </Doors>,
  );
  await act(async () => {});
}

async function page(fetchFn: jest.Mock, signedIn = true, open = jest.fn()) {
  await render(
    <Doors signedIn={signedIn} open={open}>
      <GolfPage today={TODAY} fetchFn={fetchFn} />
    </Doors>,
  );
  await act(async () => {});
}

test("golf's year is the calendar year", () => {
  expect(golfYearOf(new Date(2026, 0, 1, 9))).toEqual({
    from: "2026-01-01",
    to: "2026-12-31",
    years: "2026",
  });
  expect(golfYearOf(new Date(2026, 11, 31, 23))).toMatchObject({ years: "2026" });
});

describe("«Today»", () => {
  test("signed out, «Record your round» alone and nothing asked", async () => {
    const fetchFn = golfApi();
    const onRecord = jest.fn();
    await today(fetchFn, false, onRecord);
    await fireEvent.press(screen.getByRole("button", { name: "Record your round" }));
    expect(onRecord).toHaveBeenCalledTimes(1);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(screen.queryByTestId("golf-last")).toBeNull();
  });

  test("the last year of golf is asked, on its own endpoint", async () => {
    const fetchFn = golfApi();
    await today(fetchFn);
    expect(fetchFn.mock.calls[0][0]).toBe(
      "http://api/me/golf-rounds?from=2025-10-15&to=2026-10-15",
    );
  });

  test("the last round, a run whose round was never sent: no score", async () => {
    await today(golfApi());
    expect(screen.getByRole("header", { name: "Last round" })).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Strokes:/)).toBeNull();
  });

  test("the last round with its strokes and score against the par", async () => {
    await today(golfApi({ ...YEAR, rounds: [PLAYED, BARE] }));
    expect(screen.getByTestId("golf-last")).toHaveTextContent(/Lakeside Golf Club/);
    expect(screen.getByLabelText("Strokes: 42")).toBeOnTheScreen();
    expect(screen.getByLabelText("Par 36: +6")).toBeOnTheScreen();
    // Long names on lines of their own, never cut.
    expect(screen.getByLabelText("Holes played: 9")).toBeOnTheScreen();
    for (const name of ["Rounds played", "Holes played"]) {
      expect(screen.getByText(name).props.numberOfLines).toBeUndefined();
    }
  });

  test("this week from Monday: how many rounds and how far", async () => {
    await today(golfApi());
    const week = screen.getByTestId("golf-week");
    expect(week.props.accessibilityLabel).toMatch(/^This week, Rounds played: 1, /);
  });

  test("no round yet, or an API without golf (404): the button alone", async () => {
    await today(golfApi({ ...YEAR, rounds: [] }));
    expect(screen.queryByTestId("golf-last")).toBeNull();
    await today(golfApi(null));
    expect(screen.queryByTestId("golf-week")).toBeNull();
    expect(screen.getByRole("button", { name: "Record your round" })).toBeOnTheScreen();
  });
});

describe("«Rounds»", () => {
  test("signed out, a line to log in and nothing asked", async () => {
    const fetchFn = golfApi();
    await page(fetchFn, false);
    expect(screen.getByText("Log in to count your activities.")).toBeOnTheScreen();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  test("the calendar year is asked", async () => {
    const fetchFn = golfApi();
    await page(fetchFn);
    expect(fetchFn.mock.calls[0][0]).toBe(
      "http://api/me/golf-rounds?from=2026-01-01&to=2026-12-31",
    );
  });

  test("the year's totals, the best round and the average to par", async () => {
    const open = jest.fn();
    await page(golfApi(), true, open);
    expect(screen.getByRole("header", { name: "Season 2026" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Rounds played: 2")).toBeOnTheScreen();
    expect(screen.getByLabelText("Holes played: 9")).toBeOnTheScreen();
    // The counts on lines of their own, their names never cut.
    expect(screen.getByLabelText(/^Birdies or better: \d+$/)).toBeOnTheScreen();
    for (const name of ["Rounds played", "Holes played", "Birdies or better"]) {
      expect(screen.getByText(name).props.numberOfLines).toBeUndefined();
    }
    expect(screen.getByTestId("golf-bests")).toHaveTextContent(/Best round · 9 holes/);
    // The year's results in their colours, the best score on the yellow (C9).
    expect(
      screen.getByTestId("golf-bar", { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(screen.getByTestId("golf-best-score")).toHaveStyle({
      backgroundColor: color.accent,
    });
    expect(screen.getByTestId("golf-average")).toHaveTextContent(/\+6\.0/);
    await fireEvent.press(screen.getByTestId("golf-best"));
    expect(open).toHaveBeenCalledWith({ id: PLAYED.id });
  });

  test("the rounds, the latest first, each opening its activity", async () => {
    const open = jest.fn();
    await page(golfApi(), true, open);
    expect(screen.getByTestId(`golf-row-${PLAYED.id}`)).toHaveTextContent(
      /Lakeside Golf Club.*42 \(\+6\)/,
    );
    await fireEvent.press(screen.getByTestId(`golf-row-${BARE.id}`));
    expect(open).toHaveBeenCalledWith({ id: BARE.id });
  });

  test("no finished round: no best, the totals still", async () => {
    await page(
      golfApi({
        ...YEAR,
        rounds: [BARE],
        bests: { holes_count: null, best: null, average_to_par: null },
      }),
    );
    expect(screen.queryByTestId("golf-bests")).toBeNull();
    expect(screen.getByTestId("golf-year")).toBeOnTheScreen();
  });
});
