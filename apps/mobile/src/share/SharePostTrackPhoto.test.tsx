/**
 * «Photo with track» inside «Poster and video» (TASK-525, ADR-0422): one's
 * own run, a line to draw and an account whose name goes on the photo.
 */
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { LatLon, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { AccountState } from "../account/useAccount";
import { MessagesContext, type MessagesDoor } from "../messages/messagesDoor";
import { StravaContext, type StravaState } from "../strava/useStrava";
import type { PostRun } from "./postRun";
import { SharePost } from "./SharePost";

jest.mock("expo-file-system");
jest.mock("react-native-view-shot");
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));
// What the row opens is tested where it lives: here, that it opens.
jest.mock("./TrackPhotoSheet", () => {
  const { Text } = jest.requireActual("react-native");
  const actual = jest.requireActual("./TrackPhotoSheet");
  return {
    ...actual,
    TrackPhotoSheet: ({ username }: { username: string }) => (
      <Text>{`photo by ${username}`}</Text>
    ),
  };
});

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

function door(state: AccountState): MessagesDoor {
  return {
    apiUrl: "http://api",
    account: { state, sessionEnded: jest.fn() },
    screen: null,
    openList: jest.fn(),
    openConversation: jest.fn(),
    back: jest.fn(),
    close: jest.fn(),
    unread: null,
    recount: jest.fn(),
  };
}

const SIGNED_IN: AccountState = { status: "signedIn", session: session as Session };

function shown(node: ReactNode, state: AccountState = SIGNED_IN) {
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <MessagesContext.Provider value={door(state)}>
        <StravaContext.Provider value={STRAVA}>{node}</StravaContext.Provider>
      </MessagesContext.Provider>
    </SafeAreaProvider>,
  );
}

test("one's own run opens the photo with its line, with the account's name", async () => {
  await shown(<SharePost run={RUN} onClose={() => {}} />);
  await fireEvent.press(screen.getByRole("button", { name: "Photo with track" }));
  expect(screen.getByText("photo by Runner_42")).toBeOnTheScreen();
});

test("without an account there is no name to write, and no photo", async () => {
  await shown(<SharePost run={RUN} onClose={() => {}} />, {
    status: "signedOut",
    notice: null,
  });
  expect(screen.queryByRole("button", { name: "Photo with track" })).toBeNull();
});

test("a run without a line has no photo with it", async () => {
  await shown(
    <SharePost run={{ ...RUN, track: RUN.track.slice(0, 1) }} onClose={() => {}} />,
  );
  expect(screen.queryByRole("button", { name: "Photo with track" })).toBeNull();
});
