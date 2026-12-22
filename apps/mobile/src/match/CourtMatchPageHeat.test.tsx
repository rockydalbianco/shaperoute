import basket from "@shaperoute/shared-types/fixtures/court-match-request-basketball.json";
import heat from "@shaperoute/shared-types/fixtures/court-match-request-heat.json";
import tennis from "@shaperoute/shared-types/fixtures/court-match-request-tennis.json";
import type { CourtMatch } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";

import { CourtMatchPage } from "./CourtMatchPage";

// «Where you played» on the «Match» page of basketball and tennis (TASK-552
// part J3): the court and heat map kept with the match, as the API sends
// them to an app that says `court_heat`; without them the page is as
// before, and padel never has one.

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

const KEPT = heat as unknown as { court: CourtMatch["court"]; heat: number[] };

function page(match: CourtMatch) {
  return render(<CourtMatchPage visible onClose={() => {}} match={match} />);
}

test("tennis with its heat map: half the court and its six zones", async () => {
  await page(
    saved({ ...tennis, court: KEPT.court, heat: [300, 100, 0, 100, 0, 0] }, "tennis"),
  );
  expect(screen.getByTestId("court-heat")).toBeOnTheScreen();
  expect(screen.getAllByTestId(/^court-heat-zone-/)).toHaveLength(6);
  expect(screen.getByTestId("court-heat-zone-0")).toHaveTextContent("60%");
  expect(screen.getByText("Both ends in one half")).toBeOnTheScreen();
});

test("basketball with its heat map: three bands", async () => {
  await page(
    saved({ ...basket, court: KEPT.court, heat: [600, 300, 100] }, "basketball"),
  );
  expect(screen.getAllByTestId(/^court-heat-zone-/)).toHaveLength(3);
});

test("without a heat map, or one of another count, the page is as before", async () => {
  await page(saved(tennis, "tennis"));
  expect(screen.queryByTestId("court-heat")).toBeNull();
  await page(saved({ ...tennis, heat: [1, 2, 3] }, "tennis"));
  expect(screen.queryByTestId("court-heat")).toBeNull();
});

test("padel: never a map, whatever comes", async () => {
  await page(saved({ ...tennis, heat: [1, 2, 3, 4, 5, 6] }, "padel"));
  expect(screen.queryByTestId("court-heat")).toBeNull();
});
