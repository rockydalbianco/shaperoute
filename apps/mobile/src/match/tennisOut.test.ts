import { setCurrentOwner } from "../account/currentOwner";
import { forgetPhoneDataOf } from "../account/phoneOwners";
import { answers as answered } from "../account/testing";
import { COURT_MATCHES_ON } from "./courtOn";
import {
  forgetCourtMatchFor,
  loadCourtOutbox,
  sendWaitingCourtMatches,
} from "./courtOut";
import { loadTennisChoices, rememberTennisChoices } from "./tennisChoices";
import { newTennis, tennisGame, tennisTap, withTennisSetup } from "./tennisState";
import { loadTennisMatch, saveTennisMatch } from "./tennisStore";
import { keepTennisMatchOfRun } from "./tennisOut";

const answers = (...given: Parameters<typeof answered>): jest.Mock =>
  answered(...given);

// At «Save» the match of tennis or padel joins basketball's queue (TASK-552
// part H2a): sent with the court matches, behind the same switch, off.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const OWNER = 7;
const NOW = 1_800_000_000_000;
const MIN = 60_000;
const DAY_MS = 86_400_000;
const ON = true;
const SETUP = { format: null, side: "left_side" as const, team: null, opponent: null };

beforeEach(() => {
  written.clear();
  setCurrentOwner(OWNER);
});

function padel() {
  let m = withTennisSetup(newTennis("padel", NOW), SETUP, NOW + MIN);
  for (let i = 0; i < 6; i += 1) {
    m = tennisGame(m, "us", NOW + (2 + i) * MIN);
  }
  return tennisTap(m, "ace", NOW + 10 * MIN);
}

const track = [{ time_ms: NOW + 30_000 }, { time_ms: NOW + 40 * MIN }];
const at = NOW + 41 * MIN;

test("the switch is off: nothing is kept at «Save»", () => {
  // On since part K (2026-12-17); off is still asked for here.
  expect(COURT_MATCHES_ON).toBe(true);
  const under = padel();
  saveTennisMatch(under);
  expect(keepTennisMatchOfRun(OWNER, "a", "padel", track, at, false)).toBe(false);
  expect(loadCourtOutbox()).toEqual([]);
  expect(loadTennisMatch()).toEqual(under);
});

test("at «Save» the match waits for its run in the court queue", () => {
  const under = padel();
  saveTennisMatch(under);
  expect(keepTennisMatchOfRun(OWNER, "a", "tennis", track, at, ON)).toBe(false);
  expect(keepTennisMatchOfRun(OWNER, "a", "basketball", track, at, ON)).toBe(false);
  expect(keepTennisMatchOfRun(OWNER, "a", null, track, at, ON)).toBe(false);
  expect(keepTennisMatchOfRun(OWNER, "a", "padel", [], at, ON)).toBe(false);
  const later = track.map((fix) => ({ time_ms: fix.time_ms + DAY_MS }));
  expect(keepTennisMatchOfRun(OWNER, "a", "padel", later, at + DAY_MS, ON)).toBe(false);
  expect(loadTennisMatch()).toEqual(under);
  expect(keepTennisMatchOfRun(OWNER, "a", "padel", track, at, ON)).toBe(true);
  expect(loadTennisMatch()).toBeNull();
  const [waiting] = loadCourtOutbox();
  expect([waiting.owner, waiting.key, waiting.keptMs]).toEqual([OWNER, "a", at]);
  expect(waiting.request).toMatchObject({
    format: null,
    position: "left_side",
    score_us: 1,
    score_them: 0,
    sets: [{ us: 6, them: 0 }],
    periods: [{ from_s: 30, to_s: 390 }],
    events: [{ kind: "ace", period: null, second: null }],
  });
  forgetCourtMatchFor(OWNER, "a");
  expect(loadCourtOutbox()).toEqual([]);
});

test("it is sent as basketball's, to /me/court-matches", async () => {
  saveTennisMatch(padel());
  keepTennisMatchOfRun(OWNER, "a", "padel", track, at, ON);
  const [waiting] = loadCourtOutbox();
  const saved = {
    ...waiting.request,
    id: "a",
    activity: "padel",
    updated_at: "2026-12-12T10:00:00Z",
  };
  const fetchFn = answers({ status: 201, body: saved });
  expect(
    await sendWaitingCourtMatches("http://api", "token", OWNER, { fetchFn }, at, ON),
  ).toBe("done");
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(url).toBe("http://api/me/court-matches/a");
  expect(JSON.parse(String(init.body)).sets).toEqual([{ us: 6, them: 0 }]);
  expect(loadCourtOutbox()).toEqual([]);
});

test("an account let go takes its match, its queue and its choices along", () => {
  for (const owner of [OWNER, 8]) {
    setCurrentOwner(owner);
    saveTennisMatch(newTennis("tennis", NOW + owner));
    rememberTennisChoices({ format: "doubles", side: "left_side" });
    saveTennisMatch(padel());
    keepTennisMatchOfRun(owner, `run-${owner}`, "padel", track, at, ON);
    saveTennisMatch(newTennis("tennis", NOW + owner));
  }
  forgetPhoneDataOf(OWNER);
  expect(loadCourtOutbox().map((item) => item.key)).toEqual(["run-8"]);
  setCurrentOwner(OWNER);
  expect(loadTennisMatch()).toBeNull();
  expect(loadTennisChoices()).toEqual({ format: null, side: null });
  setCurrentOwner(8);
  expect(loadTennisMatch()?.startedMs).toBe(NOW + 8);
  expect(loadTennisChoices().format).toBe("doubles");
  for (const [uri, text] of written) {
    if (/tennis-|court-match/.test(uri)) {
      expect(text).not.toContain('"owner":7');
    }
  }
});
