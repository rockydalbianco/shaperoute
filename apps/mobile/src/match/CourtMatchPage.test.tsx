import basket from "@shaperoute/shared-types/fixtures/court-match-request-basketball.json";
import tennis from "@shaperoute/shared-types/fixtures/court-match-request-tennis.json";
import type { CourtMatch } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import {
  CourtMatchPage,
  courtOwnPoints,
  courtRoleText,
  courtTapText,
} from "./CourtMatchPage";

// The «Match» page of basketball, tennis and padel (TASK-552 part D3/H3,
// ADR-0436): the match as saved on /me/court-matches, from the contract's
// examples.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

function saved(request: object, activity: CourtMatch["activity"]): CourtMatch {
  return {
    format: null,
    team: null,
    opponent: null,
    position: null,
    periods: [],
    events: [],
    sets: null,
    ...request,
    id: "run-1",
    activity,
    updated_at: "2026-12-16T19:10:00Z",
  } as unknown as CourtMatch;
}

const BASKET = saved(basket, "basketball");
const TENNIS = saved(tennis, "tennis");
const PADEL = saved(
  { ...tennis, format: null, position: "left_side", sets: tennis.sets.slice(0, 3) },
  "padel",
);

test("basketball: score, result, position, own points, six counters, timed taps", async () => {
  const onClose = jest.fn();
  await render(<CourtMatchPage visible onClose={onClose} match={BASKET} />);
  expect(screen.getByText("Bar Sport")).toBeOnTheScreen();
  expect(screen.getByText("58")).toBeOnTheScreen();
  expect(screen.getByTestId("court-match-page-result")).toHaveTextContent("Won");
  expect(screen.getByTestId("court-match-page-role")).toHaveTextContent("Point guard");
  expect(screen.getByTestId("court-match-page-points")).toHaveTextContent("8");
  expect(screen.getByTestId("court-match-page-two")).toHaveTextContent("2");
  expect(screen.getByTestId("court-match-page-foul")).toHaveTextContent("1");
  expect(screen.queryByTestId("court-match-page-ace")).toBeNull();
  expect(screen.queryByTestId("court-match-page-set-1")).toBeNull();
  // The tap added at the end is counted but has no time.
  const taps = screen.getByTestId("court-match-page-taps");
  expect(taps).toHaveTextContent(
    "🏀 2 points Q1 3' · 🙌 Rebound Q1 4' · ✋ Foul Q2 2' · 🎯 3 points Q2 6' · ☝️ Free throw Q3 1' · 🤝 Assist Q4 9'",
  );
  await fireEvent.press(screen.getByTestId("court-match-page-done"));
  expect(onClose).toHaveBeenCalled();
});

test("tennis: sets won, format, the games of each set, four counters", async () => {
  await render(<CourtMatchPage visible onClose={jest.fn()} match={TENNIS} />);
  expect(screen.getByText("Luca / Marta")).toBeOnTheScreen();
  expect(screen.getByTestId("court-match-page-result")).toHaveTextContent("Won");
  expect(screen.getByTestId("court-match-page-role")).toHaveTextContent("Doubles");
  expect(screen.getByTestId("court-match-page-set-1")).toHaveTextContent("6–4");
  expect(screen.getByTestId("court-match-page-set-2")).toHaveTextContent("3–6");
  expect(screen.getByTestId("court-match-page-set-3")).toHaveTextContent("7–6");
  expect(screen.getByTestId("court-match-page-ace")).toHaveTextContent("1");
  expect(screen.getByTestId("court-match-page-error")).toHaveTextContent("1");
  expect(screen.queryByTestId("court-match-page-points")).toBeNull();
  expect(screen.getByTestId("court-match-page-taps")).toHaveTextContent(
    "🎯 Ace Set 1 6' · 2️⃣ Double fault Set 2 1' · ⚡ Winning shot Set 3 16'",
  );
});

test("padel: the side; nothing chosen and nothing tapped shows no role and no taps", async () => {
  await render(<CourtMatchPage visible onClose={jest.fn()} match={PADEL} />);
  expect(screen.getByTestId("court-match-page-role")).toHaveTextContent("Left side");
  const bare = saved({ score_us: 0, score_them: 0 }, "basketball");
  await render(<CourtMatchPage visible onClose={jest.fn()} match={bare} />);
  expect(screen.getByText("Us")).toBeOnTheScreen();
  expect(screen.getByText("Them")).toBeOnTheScreen();
  expect(screen.getByTestId("court-match-page-result")).toHaveTextContent("Tied");
  expect(screen.queryByTestId("court-match-page-role")).toBeNull();
  expect(screen.queryByTestId("court-match-page-taps")).toBeNull();
  expect(screen.getByTestId("court-match-page-points")).toHaveTextContent("0");
});

test("the words: own points, role, a tap of a kind the sport lacks", () => {
  expect(courtOwnPoints(BASKET)).toBe(8);
  expect(courtRoleText({ activity: "tennis", format: "singles", position: null })).toBe(
    "Singles",
  );
  expect(
    courtRoleText({ activity: "basketball", format: null, position: null }),
  ).toBeNull();
  expect(
    courtTapText({ activity: "basketball" }, { kind: "ace", period: 1, second: 0 }),
  ).toBeNull();
  expect(
    courtTapText({ activity: "padel" }, { kind: "winner", period: 2, second: 59 }),
  ).toBe("⚡ Winning shot Set 2 1'");
});
