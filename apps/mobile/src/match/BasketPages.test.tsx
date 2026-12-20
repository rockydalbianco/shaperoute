import list from "@shaperoute/shared-types/fixtures/court-match-list.json";
import type { CourtMatchList, CourtMatchRow } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { Doors } from "../sportmode/testing";
import { BasketPage } from "./BasketPage";
import { BasketToday } from "./BasketToday";
import { MatchesTabIcon } from "./MatchesTabIcon";

// «Today» and «Matches» of the basketball mode (TASK-552 part D2b): the
// last match with the player's own points, the week, the season's totals,
// the records and the matches, each opening its activity.

const TODAY = new Date(2026, 10, 5, 12);
// The example's two matches, on the phone's own days (any time zone):
// Monday 2 November, its match never sent, and Sunday 1 November.
const at = (day: number) => new Date(2026, 10, day, 19).toISOString();
const [BARE, PLAYED] = (list.matches as CourtMatchRow[]).map((match, i) => ({
  ...match,
  started_at: at(2 - i),
}));
const SEASON: CourtMatchList = { ...(list as CourtMatchList), matches: [BARE, PLAYED] };

/** An API that answers GET /me/court-matches with `season`. */
function courtApi(season: CourtMatchList | null = SEASON): jest.Mock {
  return jest.fn(async (url: string) => {
    if (url.includes("/me/court-matches?")) {
      return season === null
        ? Response.json(
            { error: { code: "http_error", message: "Not Found" } },
            { status: 404 },
          )
        : Response.json(season, { status: 200 });
    }
    throw new Error(`Not asked here: ${url}`);
  });
}

const EMPTY: CourtMatchList = {
  ...SEASON,
  matches: [],
  totals: {
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    taps: {},
    points: 0,
    distance_m: 0,
  },
  records: { points: null, distance: null },
};

async function today(fetchFn: jest.Mock, signedIn = true, onRecord = jest.fn()) {
  await render(
    <Doors signedIn={signedIn}>
      <BasketToday onRecord={onRecord} today={TODAY} fetchFn={fetchFn} />
    </Doors>,
  );
  await act(async () => {});
}

async function page(fetchFn: jest.Mock, signedIn = true, open = jest.fn()) {
  await render(
    <Doors signedIn={signedIn} open={open}>
      <BasketPage today={TODAY} fetchFn={fetchFn} />
    </Doors>,
  );
  await act(async () => {});
}

describe("«Today»", () => {
  test("signed out, «Record your match» alone and nothing asked", async () => {
    const fetchFn = courtApi();
    const onRecord = jest.fn();
    await today(fetchFn, false, onRecord);
    await fireEvent.press(screen.getByRole("button", { name: "Record your match" }));
    expect(onRecord).toHaveBeenCalledTimes(1);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(screen.queryByTestId("basket-last")).toBeNull();
  });

  test("the last year of basketball is asked, on its own endpoint", async () => {
    const fetchFn = courtApi();
    await today(fetchFn);
    expect(fetchFn.mock.calls[0][0]).toBe(
      "http://api/me/court-matches?sport=basketball&from=2025-11-06&to=2026-11-06",
    );
  });

  test("the last match, a run whose match was never sent: its day and numbers", async () => {
    await today(courtApi());
    expect(screen.getByRole("header", { name: "Last match" })).toBeOnTheScreen();
    expect(screen.queryByTestId("basket-last-line")).toBeNull();
    expect(screen.queryByTestId("basket-last-result")).toBeNull();
    expect(screen.getByLabelText("Points scored: 0")).toBeOnTheScreen();
  });

  test("the last match with its teams, score, result and own points", async () => {
    await today(courtApi({ ...SEASON, matches: [PLAYED, BARE] }));
    expect(screen.getByTestId("basket-last-line")).toHaveTextContent(
      "Bar Sport 58–52 Real Stazione",
    );
    expect(screen.getByTestId("basket-last-result")).toHaveTextContent("Won");
    expect(screen.getByLabelText("Points scored: 8")).toBeOnTheScreen();
  });

  test("this week from Monday: how many and how far, a bar a day", async () => {
    await today(courtApi());
    const week = screen.getByTestId("matches-week");
    expect(week.props.accessibilityLabel).toMatch(/^This week, Matches played: 1, /);
    expect(screen.getByTestId("matches-week-bar-0")).toBeOnTheScreen();
    expect(screen.queryByTestId("matches-week-bar-6")).toBeNull();
  });

  test("no match yet, or an API without court matches (404): the button alone", async () => {
    await today(courtApi(EMPTY));
    expect(screen.queryByTestId("basket-last")).toBeNull();
    expect(screen.queryByTestId("matches-week")).toBeNull();
    await today(courtApi(null));
    expect(screen.getByRole("button", { name: "Record your match" })).toBeOnTheScreen();
    expect(screen.queryByTestId("basket-last")).toBeNull();
  });
});

describe("«Matches»", () => {
  test("signed out, a line to log in and nothing asked", async () => {
    const fetchFn = courtApi();
    await page(fetchFn, false);
    expect(screen.getByRole("header", { name: "Matches" })).toBeOnTheScreen();
    expect(screen.getByText("Log in to count your activities.")).toBeOnTheScreen();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  test("the season's totals, from August to July", async () => {
    const fetchFn = courtApi();
    await page(fetchFn);
    expect(fetchFn.mock.calls[0][0]).toBe(
      "http://api/me/court-matches?sport=basketball&from=2026-08-01&to=2027-07-31",
    );
    expect(screen.getByText("Season 2026/27")).toBeOnTheScreen();
    expect(screen.getByLabelText("Matches played: 2")).toBeOnTheScreen();
    expect(screen.getByLabelText("Wins: 1")).toBeOnTheScreen();
    expect(screen.getByLabelText("Points scored: 8")).toBeOnTheScreen();
  });

  test("the records and the matches open their activity", async () => {
    const open = jest.fn();
    await page(courtApi(), true, open);
    const best = screen.getByTestId("basket-best-points");
    expect(best.props.accessibilityLabel).toMatch(/^Points scored, .*, 8$/);
    await fireEvent.press(best);
    expect(open).toHaveBeenLastCalledWith({ id: PLAYED.id });
    await fireEvent.press(screen.getByTestId(`basket-row-${BARE.id}`));
    expect(open).toHaveBeenLastCalledWith({ id: BARE.id });
    const row = screen.getByTestId(`basket-row-${PLAYED.id}`);
    expect(row.props.accessibilityLabel).toMatch(
      /^Bar Sport 58–52 Real Stazione, .* · Won, /,
    );
  });

  test("no match yet: the totals at zero, no records, no list", async () => {
    await page(courtApi(EMPTY));
    expect(screen.getByLabelText("Matches played: 0")).toBeOnTheScreen();
    expect(screen.queryByTestId("basket-bests")).toBeNull();
    expect(screen.queryByTestId("basket-all")).toBeNull();
  });

  test("an API without court matches yet (404): the title alone, no error", async () => {
    await page(courtApi(null));
    expect(screen.getByRole("header", { name: "Matches" })).toBeOnTheScreen();
    expect(screen.queryByTestId("basket-season")).toBeNull();
  });
});

test("the tabs: the basketball for «Today», the calendar for «Matches»", async () => {
  await render(
    <>
      <MatchesTabIcon sport="basketball" name="today" selected />
      <MatchesTabIcon sport="basketball" name="matches" selected={false} />
    </>,
  );
  expect(screen.getByTestId("matches-tab-today-on")).toBeOnTheScreen();
  expect(screen.getByTestId("matches-tab-matches-off")).toBeOnTheScreen();
});
