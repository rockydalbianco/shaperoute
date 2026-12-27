/**
 * Along a route the watch, the live and the calories are of what is recorded,
 * not of the sport left in «Settings».
 */
import type { Activity, RunActivity } from "@shaperoute/shared-types";
import { render } from "@testing-library/react-native";

import { LiveNavigationCard } from "../navigation/LiveRunViews";
import { useRunNumbers } from "../screens/RunPanel";
import type { Sport } from "../settings/sport";
import { useWatch } from "../watch/useWatch";

jest.mock("./routesOnly", () => ({ ROUTES_ONLY: true }));
let mockSettings: Sport = "run";
jest.mock("../settings/useSport", () => ({ useSport: () => mockSettings }));
jest.mock("../watch/useWatch", () => ({ useWatch: jest.fn(() => null) }));
jest.mock("../screens/RunPanel", () => {
  const actual = jest.requireActual("../screens/RunPanel");
  return { ...actual, useRunNumbers: jest.fn(actual.useRunNumbers) };
});
const mockLive = jest.fn((_props: { sport?: RunActivity }) => null);
jest.mock("../liveShare/LiveShareButton", () => ({
  LiveShareButton: (props: { sport?: RunActivity }) => mockLive(props),
}));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

test.each<[string, Sport, Activity | undefined, RunActivity]>([
  ["a friend's canoe with «Run» in «Settings»", "run", "paddling", "paddling"],
  ["a bike's route with «Run» in «Settings»", "run", "cycling", "cycling"],
  ["a run's route with «Bike» in «Settings»", "bike", undefined, "running"],
])("%s", async (_name, settings, activity, recorded) => {
  mockSettings = settings;
  await render(<LiveNavigationCard onStop={jest.fn()} activity={activity} />);
  expect(jest.mocked(useWatch).mock.lastCall?.[0]).toBe(recorded);
  expect(jest.mocked(useRunNumbers).mock.lastCall?.[4]).toBe(recorded);
  expect(mockLive.mock.lastCall?.[0].sport).toBe(recorded);
});
