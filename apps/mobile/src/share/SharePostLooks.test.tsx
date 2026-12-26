/**
 * «Share» with the ready looks on (TASK-699 part A2, ADR-0508): what opens on
 * them, and what still opens the editor of before.
 */
import type { LatLon } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { StravaContext, type StravaState } from "../strava/useStrava";
import type { PostRun } from "./postRun";
import { SharePost } from "./SharePost";

jest.mock("expo-file-system");
jest.mock("react-native-view-shot");
jest.mock("react-native-webview");
jest.mock("./looks/shareLooksOn", () => ({ SHARE_LOOKS_ON: true }));

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const RUN: PostRun = {
  key: "run-1",
  title: "Heart in Trento",
  track: Array.from({ length: 21 }, (_, i): LatLon => [
    46.06 + (i * 50) / 111_195,
    11.12,
  ]),
  distanceM: 1000,
  durationMs: (5 * 60 + 30) * 1000,
};

const STRAVA: StravaState = {
  status: { available: false, connected: false, athlete: null },
  busy: null,
  problem: null,
  ensure: () => {},
  connect: jest.fn(),
  disconnect: () => {},
  activityOf: async () => ({
    kind: "ok",
    value: { status: "not_sent", url: null },
    http: 200,
  }),
  send: jest.fn(),
};

function shown(run: PostRun = RUN, from: { owner?: string; first?: "photo" } = {}) {
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <StravaContext.Provider value={STRAVA}>
        <SharePost run={run} onClose={() => {}} {...from} />
      </StravaContext.Provider>
    </SafeAreaProvider>,
  );
}

test("one's own run opens on the looks, and «Edit» is the editor", async () => {
  await shown();
  expect(screen.getByTestId("look-choice-night")).toBeSelected();
  expect(screen.queryByTestId("share-format-poster")).toBeNull();
  await fireEvent.press(screen.getByTestId("looks-edit"));
  expect(screen.queryByTestId("look-choice-night")).toBeNull();
  expect(screen.getByTestId("share-format-poster")).toBeTruthy();
  expect(screen.getByTestId("share-format-video")).toBeTruthy();
});

test("another member's post and a format asked for open the editor", async () => {
  const other = await shown(RUN, { owner: "ada" });
  expect(screen.queryByTestId("look-choice-night")).toBeNull();
  await other.unmount();
  await shown(RUN, { first: "photo" });
  expect(screen.queryByTestId("look-choice-night")).toBeNull();
  expect(screen.getByTestId("share-formats")).toBeTruthy();
});

test("the gym and a match keep their own card", async () => {
  const gym = await shown({ ...RUN, activity: "gym", track: [] });
  expect(screen.queryByTestId("look-choice-night")).toBeNull();
  await gym.unmount();
  await shown({ ...RUN, activity: "football" });
  expect(screen.queryByTestId("look-choice-night")).toBeNull();
});
