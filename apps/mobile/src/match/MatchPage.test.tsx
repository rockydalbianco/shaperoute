/**
 * The «Match» page of an activity (TASK-552 part B5e, ADR-0436): the match
 * as saved, its score and result, the four counts and the taps with their
 * minute, and the heat map kept with it; none without one.
 */
import heated from "@shaperoute/shared-types/fixtures/match-heat.json";
import request from "@shaperoute/shared-types/fixtures/match.json";
import type { Match, MatchPitch } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { keptHeat, MatchPage, minuteOfSaved } from "./MatchPage";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const SAVED = {
  ...request,
  id: "4b2d7f0e-run",
  activity: "football",
  pitch: null,
  heat: null,
  updated_at: "2026-12-05T19:10:00Z",
} as Match;
const WITH_HEAT = {
  ...SAVED,
  pitch: heated.pitch as MatchPitch,
  heat: heated.heat,
} as Match;

test("the score, the result, the counts and the taps with their minute", async () => {
  const onClose = jest.fn();
  await render(<MatchPage visible onClose={onClose} match={SAVED} />);
  expect(screen.getByText("Match")).toBeOnTheScreen();
  expect(screen.getByText("Bar Sport")).toBeOnTheScreen();
  expect(screen.getByText("Real Stazione")).toBeOnTheScreen();
  expect(screen.getByTestId("match-page-result")).toHaveTextContent("Won");
  expect(screen.getByTestId("match-page-goal")).toHaveTextContent("2");
  expect(screen.getByTestId("match-page-assist")).toHaveTextContent("1");
  expect(screen.getByTestId("match-page-yellow")).toHaveTextContent("1");
  expect(screen.getByTestId("match-page-red")).toHaveTextContent("0");
  // The second half goes on from the first one's 31 minutes; the goal added
  // at the end has no minute.
  expect(screen.getByTestId("match-page-taps")).toHaveTextContent(
    "⚽ Goal 24' · 🤝 Assist 37' · 🟨 Yellow card 57'",
  );
  // Saved without a heat map: none.
  expect(screen.queryByTestId("pitch-heat")).toBeNull();
  await fireEvent.press(screen.getByTestId("match-page-done"));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("the heat map kept with the match, on its pitch", async () => {
  await render(<MatchPage visible onClose={jest.fn()} match={WITH_HEAT} />);
  expect(screen.getByText("Where you played")).toBeOnTheScreen();
  const drawn = screen.queryAllByTestId(/^pitch-heat-zone-/);
  expect(drawn).toHaveLength(heated.heat.filter((seconds) => seconds > 0).length);
});

test("no names: «Us» and «Them»; a draw and a loss", async () => {
  await render(
    <MatchPage
      visible
      onClose={jest.fn()}
      match={{ ...SAVED, team: null, opponent: null, score_us: 1, score_them: 1 }}
    />,
  );
  expect(screen.getByText("Us")).toBeOnTheScreen();
  expect(screen.getByText("Them")).toBeOnTheScreen();
  expect(screen.getByTestId("match-page-result")).toHaveTextContent("Tied");
  await render(
    <MatchPage
      visible
      onClose={jest.fn()}
      match={{ ...SAVED, score_us: 0, score_them: 3, events: [] }}
    />,
  );
  expect(screen.getByTestId("match-page-result")).toHaveTextContent("Lost");
  expect(screen.queryByTestId("match-page-taps")).toBeNull();
});

test("a heat map that is not one, or without its pitch, is not drawn", () => {
  expect(keptHeat(WITH_HEAT)).toEqual(heated.heat);
  expect(keptHeat({ ...WITH_HEAT, pitch: null })).toBeNull();
  expect(keptHeat({ ...WITH_HEAT, heat: heated.heat.slice(1) })).toBeNull();
  expect(keptHeat({ ...WITH_HEAT, heat: [-1, ...heated.heat.slice(1)] })).toBeNull();
  // The minute of a tap without its time: none.
  expect(minuteOfSaved(SAVED, { kind: "goal", half: null, second: null })).toBeNull();
  expect(minuteOfSaved(SAVED, { kind: "goal", half: 1, second: 0 })).toBe(1);
});
