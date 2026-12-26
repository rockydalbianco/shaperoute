import type { CourtMatchList, CourtMatchRow } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { saveLanguageChoice } from "../i18n/language";
import { Doors } from "../sportmode/testing";
import { scoresWhole } from "./MatchesPage";
import { TennisPage } from "./TennisPage";
import { TennisToday } from "./TennisToday";

// «Today» and «Matches» of the tennis and padel modes (TASK-552 part H2b):
// the last match with its sets, the week, the season's totals with the
// aces, the record of the kilometres and the matches, each opening its
// activity.

const TODAY = new Date(2026, 10, 5, 12);
const at = (day: number) => new Date(2026, 10, day, 19).toISOString();
const TAPS = { ace: 0, double_fault: 0, winner: 0, error: 0 };
const BARE: CourtMatchRow = {
  id: "bare",
  started_at: at(2),
  distance_m: 2100,
  duration_s: 3600,
  indoor: false,
  format: null,
  team: null,
  opponent: null,
  position: null,
  score_us: null,
  score_them: null,
  sets: null,
  taps: TAPS,
  points: null,
};
const PLAYED: CourtMatchRow = {
  ...BARE,
  id: "played",
  started_at: at(1),
  distance_m: 3400,
  format: "doubles",
  team: "Luca / Marta",
  opponent: "Circolo Lago",
  score_us: 2,
  score_them: 1,
  sets: [
    { us: 6, them: 4 },
    { us: 3, them: 6 },
    { us: 7, them: 6 },
  ],
  taps: { ...TAPS, ace: 5, error: 3 },
};
const SEASON: CourtMatchList = {
  activity: "tennis",
  from: "2026-08-01",
  to: "2027-07-31",
  matches: [BARE, PLAYED],
  totals: {
    played: 2,
    wins: 1,
    draws: 0,
    losses: 0,
    taps: { ace: 5, double_fault: 0, winner: 0, error: 3 },
    points: null,
    distance_m: 5500,
  },
  records: { points: null, distance: { id: "played", value: 3400 } },
};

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

async function today(fetchFn: jest.Mock, sport: "tennis" | "padel" = "tennis") {
  await render(
    <Doors signedIn>
      <TennisToday sport={sport} onRecord={jest.fn()} today={TODAY} fetchFn={fetchFn} />
    </Doors>,
  );
  await act(async () => {});
}

async function page(fetchFn: jest.Mock, signedIn = true, open = jest.fn()) {
  await render(
    <Doors signedIn={signedIn} open={open}>
      <TennisPage sport="tennis" today={TODAY} fetchFn={fetchFn} />
    </Doors>,
  );
  await act(async () => {});
}

describe("«Today»", () => {
  test("each sport asks its own matches", async () => {
    const fetchFn = courtApi();
    await today(fetchFn, "padel");
    expect(fetchFn.mock.calls[0][0]).toBe(
      "http://api/me/court-matches?sport=padel&from=2025-11-06&to=2026-11-06",
    );
  });

  test("the last match: a run never sent shows its day and numbers", async () => {
    await today(courtApi());
    expect(screen.getByTestId("tennis-last-match")).toBeOnTheScreen();
    expect(screen.queryByTestId("tennis-last-line")).toBeNull();
    expect(screen.queryByTestId("tennis-last-result")).toBeNull();
  });

  test("the last match with its sets and result", async () => {
    await today(courtApi({ ...SEASON, matches: [PLAYED] }));
    expect(screen.getByTestId("tennis-last-line")).toHaveTextContent(
      "Luca / Marta 2–1 Circolo Lago · 6-4 3-6 7-6",
    );
    expect(screen.getByTestId("tennis-last-result")).toHaveTextContent("Won");
  });

  test("no match, or an API without court matches: the button alone", async () => {
    await today(courtApi(null));
    expect(screen.getByRole("button", { name: "Record your match" })).toBeOnTheScreen();
    expect(screen.queryByTestId("tennis-last-match")).toBeNull();
  });
});

describe("«Matches»", () => {
  test("signed out, a word and nothing asked", async () => {
    const fetchFn = courtApi();
    await page(fetchFn, false);
    expect(screen.getByText("Log in to count your activities.")).toBeOnTheScreen();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  test("the season with the aces, the record and the matches open", async () => {
    const open = jest.fn();
    await page(courtApi(), true, open);
    const season = screen.getByTestId("tennis-season");
    expect(season).toHaveTextContent(/2Matches played/);
    expect(season).toHaveTextContent(/1Wins/);
    expect(season).toHaveTextContent(/5Ace/);
    await fireEvent.press(screen.getByTestId("tennis-best-distance"));
    expect(open).toHaveBeenLastCalledWith({ id: "played" });
    expect(screen.getByTestId("tennis-row-played")).toHaveTextContent(
      /6-\u20604 3-\u20606 7-\u20606/,
    );
    await fireEvent.press(screen.getByTestId("tennis-row-bare"));
    expect(open).toHaveBeenLastCalledWith({ id: "bare" });
  });

  test.each([
    ["it", "Vinta"],
    ["de", "Gewonnen"],
  ] as const)("long names of two pairs never cut the sets (%s)", async (lang, won) => {
    saveLanguageChoice(lang);
    try {
      const long = {
        ...PLAYED,
        team: "Bartolomeo Santacaterina / Massimiliano Dallapiccola",
        opponent: "Schwarzenberger / Hinterholzer",
      };
      await page(courtApi({ ...SEASON, matches: [long] }));
      const line = screen.getByText(/Santacaterina.*Hinterholzer · /);
      expect(line.props.numberOfLines).toBeUndefined();
      // Every score is one word, whatever the width.
      expect(line).toHaveTextContent(/ 2–\u20601 .* 6-\u20604 3-\u20606 7-\u20606$/);
      expect(screen.getByTestId("tennis-row-played")).toHaveTextContent(
        new RegExp(won),
      );
    } finally {
      saveLanguageChoice("phone");
    }
  });

  test("a dash in a name is left alone", () => {
    expect(scoresWhole("Under-19 2–1 Sant-Anna")).toBe("Under-19 2–\u20601 Sant-Anna");
  });

  test("before the first match, no record", async () => {
    await page(
      courtApi({ ...SEASON, matches: [], records: { points: null, distance: null } }),
    );
    expect(screen.queryByTestId("tennis-bests")).toBeNull();
    expect(screen.queryByTestId("tennis-all")).toBeNull();
  });
});
