import list from "@shaperoute/shared-types/fixtures/match-list.json";
import type { MatchList, MatchRow } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { Doors } from "../sportmode/testing";
import { MatchesPage } from "./MatchesPage";
import { MatchesTabIcon } from "./MatchesTabIcon";
import { MatchesToday } from "./MatchesToday";

// «Today» and «Matches» of the football and five-a-side mode (TASK-552
// part B4b): the season from August to July, the last match, the week,
// the totals, the records and the matches, each opening its activity.

const TODAY = new Date(2026, 10, 5, 12);
// The example's two matches, on the phone's own days (any time zone):
// Monday 2 November, its match never sent, and Sunday 1 November.
const at = (day: number) => new Date(2026, 10, day, 19).toISOString();
const [BARE, PLAYED] = (list.matches as MatchRow[]).map((match, i) => ({
  ...match,
  started_at: at(2 - i),
}));
const SEASON: MatchList = { ...(list as MatchList), matches: [BARE, PLAYED] };

/** An API that answers GET /me/matches with `season`. */
function matchesApi(season: MatchList = SEASON): jest.Mock {
  return jest.fn(async (url: string) => {
    if (url.includes("/me/matches?")) {
      return Response.json(season, { status: 200 });
    }
    throw new Error(`Not asked here: ${url}`);
  });
}

const EMPTY: MatchList = {
  ...SEASON,
  matches: [],
  totals: {
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goals: 0,
    assists: 0,
    distance_m: 0,
  },
  records: { goals: null, distance: null },
};

async function today(fetchFn: jest.Mock, signedIn = true, onRecord = jest.fn()) {
  await render(
    <Doors signedIn={signedIn}>
      <MatchesToday
        sport="football"
        onRecord={onRecord}
        today={TODAY}
        fetchFn={fetchFn}
      />
    </Doors>,
  );
  await act(async () => {});
}

async function page(fetchFn: jest.Mock, signedIn = true, open = jest.fn()) {
  await render(
    <Doors signedIn={signedIn} open={open}>
      <MatchesPage sport="futsal" today={TODAY} fetchFn={fetchFn} />
    </Doors>,
  );
  await act(async () => {});
}

describe("«Today»", () => {
  test("signed out, «Record your match» alone and nothing asked", async () => {
    const fetchFn = matchesApi();
    const onRecord = jest.fn();
    await today(fetchFn, false, onRecord);
    await fireEvent.press(screen.getByRole("button", { name: "Record your match" }));
    expect(onRecord).toHaveBeenCalledTimes(1);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(screen.queryByTestId("matches-last")).toBeNull();
  });

  test("the last year is asked, across the season's turn (part B7)", async () => {
    const fetchFn = matchesApi();
    await today(fetchFn);
    // Not the season from August: «Matches» asks that one.
    expect(fetchFn.mock.calls[0][0]).toBe(
      "http://api/me/matches?sport=football&from=2025-11-06&to=2026-11-06",
    );
  });

  test("the last match, a run whose match was never sent: its day and numbers", async () => {
    await today(matchesApi());
    expect(screen.getByRole("header", { name: "Last match" })).toBeOnTheScreen();
    expect(screen.queryByTestId("matches-last-line")).toBeNull();
    expect(screen.queryByTestId("matches-last-result")).toBeNull();
    expect(screen.getByLabelText("Goals scored: 0")).toBeOnTheScreen();
  });

  test("the last match with its teams, score and result", async () => {
    await today(matchesApi({ ...SEASON, matches: [PLAYED, BARE] }));
    expect(screen.getByTestId("matches-last-line")).toHaveTextContent(
      "Bar Sport 4–2 Real Stazione",
    );
    expect(screen.getByTestId("matches-last-result")).toHaveTextContent("Won");
    expect(screen.getByLabelText("Goals scored: 2")).toBeOnTheScreen();
  });

  test("this week from Monday: how many and how far, a bar a day", async () => {
    // Monday 2 and Sunday 1 November: one in this week.
    await today(matchesApi());
    const week = screen.getByTestId("matches-week");
    expect(week.props.accessibilityLabel).toMatch(/^This week, Matches played: 1, /);
    expect(screen.getByTestId("matches-week-bar-0")).toBeOnTheScreen();
    expect(screen.queryByTestId("matches-week-bar-6")).toBeNull();
  });

  test("no match yet: the button alone", async () => {
    await today(matchesApi(EMPTY));
    expect(screen.queryByTestId("matches-last")).toBeNull();
    expect(screen.queryByTestId("matches-week")).toBeNull();
  });
});

describe("«Matches»", () => {
  test("signed out, a line to log in and nothing asked", async () => {
    const fetchFn = matchesApi();
    await page(fetchFn, false);
    expect(screen.getByRole("header", { name: "Matches" })).toBeOnTheScreen();
    expect(screen.getByText("Log in to count your activities.")).toBeOnTheScreen();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  test("the season's totals", async () => {
    const fetchFn = matchesApi();
    await page(fetchFn);
    expect(fetchFn.mock.calls[0][0]).toBe(
      "http://api/me/matches?sport=futsal&from=2026-08-01&to=2027-07-31",
    );
    expect(screen.getByText("Season 2026/27")).toBeOnTheScreen();
    expect(screen.getByLabelText("Matches played: 2")).toBeOnTheScreen();
    expect(screen.getByLabelText("Wins: 1")).toBeOnTheScreen();
    expect(screen.getByLabelText("Goals scored: 2")).toBeOnTheScreen();
  });

  test("the records and the matches open their activity", async () => {
    const open = jest.fn();
    await page(matchesApi(), true, open);
    await fireEvent.press(screen.getByTestId("matches-best-goals"));
    expect(open).toHaveBeenLastCalledWith({ id: PLAYED.id });
    await fireEvent.press(screen.getByTestId(`matches-row-${BARE.id}`));
    expect(open).toHaveBeenLastCalledWith({ id: BARE.id });
    const row = screen.getByTestId(`matches-row-${PLAYED.id}`);
    expect(row.props.accessibilityLabel).toMatch(
      /^Bar Sport 4–2 Real Stazione, .* · Won, /,
    );
  });

  test("no match yet: the totals at zero, no records, no list", async () => {
    await page(matchesApi(EMPTY));
    expect(screen.getByLabelText("Matches played: 0")).toBeOnTheScreen();
    expect(screen.queryByTestId("matches-bests")).toBeNull();
    expect(screen.queryByTestId("matches-all")).toBeNull();
  });
});

test("the tabs: the sport's sign for «Today», the calendar for «Matches»", async () => {
  await render(
    <>
      <MatchesTabIcon sport="football" name="today" selected />
      <MatchesTabIcon sport="futsal" name="matches" selected={false} />
    </>,
  );
  expect(screen.getByTestId("matches-tab-today-on")).toBeOnTheScreen();
  expect(screen.getByTestId("matches-tab-matches-off")).toBeOnTheScreen();
});
