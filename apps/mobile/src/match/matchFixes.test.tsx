/**
 * What the scan of 2026-12-05 found in the football and five-a-side match
 * (TASK-552 part B7, ADR-0436): «Keep running» after the end goes on with
 * the half that was on, its stopped minutes counted (the user's choice);
 * «Undo» takes back the point a goal raised; «Today» shows the last match
 * across the 1st of August.
 */
import list from "@shaperoute/shared-types/fixtures/match-list.json";
import type { MatchList, MatchRow } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import type { FreeRun } from "../navigation/freeRun";
import { Doors } from "../sportmode/testing";
import { START_MS, trackOf } from "../water/fakeTrack";
import { MatchEnd } from "./MatchEnd";
import { MatchesToday } from "./MatchesToday";
import { MatchLive } from "./MatchLive";
import { newMatch, whistle, withSetup } from "./matchState";
import { loadMatch, saveMatch } from "./matchStore";

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const MIN = 60_000;

beforeEach(() => {
  written.clear();
  setCurrentOwner(7);
});

function stopped(minutes: number): FreeRun {
  const track = trackOf([{ mps: 3, seconds: minutes * 60 }]);
  return { version: 1, route: [], track, status: "stopped", activity: "running" };
}

test("«Keep running» after «Stop» goes on with the first half, minutes counted", async () => {
  // Whistle at 1', stopped at 20' in the first half.
  saveMatch(
    whistle(
      withSetup(newMatch("football", START_MS), {
        format: "eleven",
        team: null,
        opponent: null,
        position: null,
      }),
      START_MS + MIN,
    ),
  );
  const run = stopped(20);
  const end = await render(
    <MatchEnd run={run} activity="football" now={() => START_MS + 21 * MIN} />,
  );
  expect(loadMatch()?.closedAtEnd).toBe(true);
  await end.unmount();
  // Back at 24': the first half, at its 24th minute, not «Half-time».
  await render(
    <MatchLive sport="football" track={run.track} now={() => START_MS + 24 * MIN} />,
  );
  // (Its whistle button says «Half-time»: it ends the first half.)
  expect(screen.getByText("1st half · 24'")).toBeOnTheScreen();
  expect(loadMatch()?.halves).toEqual([{ fromMs: START_MS + MIN, toMs: null }]);
});

test("«Undo» on a goal by mistake takes its point back", async () => {
  saveMatch(
    whistle(
      withSetup(newMatch("futsal", START_MS), {
        format: null,
        team: null,
        opponent: null,
        position: null,
      }),
      START_MS + MIN,
    ),
  );
  const track = trackOf([{ mps: 3, seconds: 5 * 60 }]);
  await render(
    <MatchLive sport="futsal" track={track} now={() => START_MS + 5 * MIN} />,
  );
  await fireEvent.press(screen.getByRole("button", { name: "Goal: 0" }));
  expect(loadMatch()?.scoreUs).toBe(1);
  await fireEvent.press(screen.getByRole("button", { name: "Undo" }));
  expect(screen.getByRole("button", { name: "Goal: 0" })).toBeOnTheScreen();
  expect(loadMatch()?.scoreUs).toBe(0);
});

test("«Today» on the 2nd of August asks the last year and shows July's match", async () => {
  const today = new Date(2027, 7, 2, 12);
  const [played] = list.matches as MatchRow[];
  const last: MatchList = {
    ...(list as MatchList),
    matches: [{ ...played, started_at: new Date(2027, 6, 28, 19).toISOString() }],
  };
  const fetchFn: jest.Mock = jest.fn(async (url: string) => {
    if (url.includes("/me/matches?")) {
      return Response.json(last, { status: 200 });
    }
    throw new Error(`Not asked here: ${url}`);
  });
  await render(
    <Doors signedIn>
      <MatchesToday
        sport="football"
        onRecord={jest.fn()}
        today={today}
        fetchFn={fetchFn}
      />
    </Doors>,
  );
  await act(async () => {});
  expect(fetchFn.mock.calls[0][0]).toBe(
    "http://api/me/matches?sport=football&from=2026-08-03&to=2027-08-03",
  );
  expect(screen.getByTestId("matches-last")).toBeOnTheScreen();
  // The week from Monday 2 August: nothing yet in it.
  expect(screen.getByTestId("matches-week")).toBeOnTheScreen();
});
