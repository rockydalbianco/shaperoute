import activity from "@shaperoute/shared-types/fixtures/activity.json";
import heated from "@shaperoute/shared-types/fixtures/match-heat.json";
import request from "@shaperoute/shared-types/fixtures/match.json";
import myDetails from "@shaperoute/shared-types/fixtures/my-drawing-details.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { MyDrawing, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { useState } from "react";

import type { Account } from "../account/useAccount";
import type { ActivityDetail } from "../api/activities";
import { DrawingsContext, useDrawingsOf } from "../social/drawingsDoor";
import { FollowsContext } from "../social/followsDoor";
import { ActivityCard } from "./ActivityCard";

// «Match» on the card of a football or five-a-side activity (TASK-552 part
// B5e, ADR-0436): there once the API gives its match, and it opens the
// page with the score and the heat map; none for a run without a match,
// for another sport, or while the mode is off.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
const switches = { on: true };
jest.mock("../match/matchesOn", () => ({
  get MATCHES_ON() {
    return switches.on;
  },
}));

const URL = "http://api";
const MINE = myDetails as MyDrawing;
const RUN = { ...activity, id: MINE.key } as unknown as ActivityDetail;
const FOOTBALL = { ...RUN, activity: "football" } as unknown as ActivityDetail;
const DRAWING = `/me/activities/${MINE.key}/drawing`;
const MATCH = `/me/matches/${MINE.key}`;
const SAVED = {
  ...request,
  ...heated,
  id: MINE.key,
  activity: "football",
  updated_at: "2026-12-05T19:10:00Z",
};

function account(): Account {
  return {
    state: { status: "signedIn", session: session as Session },
    busy: null,
    problem: null,
    signUp: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(),
    deleteAccount: jest.fn(),
    editProfile: jest.fn(),
    changeEmail: jest.fn(),
    changePhone: jest.fn(),
    changeNotifications: jest.fn(),
    clearProblem: jest.fn(),
    sessionEnded: jest.fn(),
  };
}

/** The API: the run's drawing, and its match or none. */
function api(match: Response | null): jest.Mock {
  return jest.fn(async (url: string) => {
    const path = url.replace(URL, "");
    if (path === DRAWING) {
      return Response.json(MINE);
    }
    if (path === MATCH && match !== null) {
      return match.clone();
    }
    if (path === MATCH) {
      return Response.json(
        { error: { code: "http_error", message: "No match." } },
        { status: 404 },
      );
    }
    throw new Error(`No answer for ${path}`);
  });
}

function Card({ fetchFn, run }: { fetchFn: jest.Mock; run: ActivityDetail }) {
  const [account_] = useState(account);
  const door = useDrawingsOf(
    URL,
    account_,
    { onOpened: jest.fn(), onBack: jest.fn() },
    {
      fetchFn,
      key: null,
    },
  );
  return (
    <DrawingsContext.Provider value={door}>
      <FollowsContext.Provider
        value={{ apiUrl: URL, account: account_, openProfile: jest.fn() }}
      >
        <ActivityCard activity={run} onDelete={jest.fn()} />
      </FollowsContext.Provider>
    </DrawingsContext.Provider>
  );
}

let fetchSpy: jest.SpyInstance;

async function shown(run: ActivityDetail, match: Response | null) {
  const fetchFn = api(match);
  // The card asks the match with the app's own fetch.
  fetchSpy = jest.spyOn(global, "fetch").mockImplementation(fetchFn as never);
  await render(<Card fetchFn={fetchFn} run={run} />);
  await waitFor(() =>
    expect(screen.getByTestId("activity-card-heading")).toHaveTextContent(
      "Sunday heart by the river",
    ),
  );
  return fetchFn;
}

afterEach(() => {
  fetchSpy?.mockRestore();
  switches.on = true;
});

test("a match: «Match» opens its page, with the score and the heat map", async () => {
  await shown(FOOTBALL, Response.json(SAVED));
  await fireEvent.press(await screen.findByTestId("activity-match"));
  expect(await screen.findByTestId("match-page")).toBeOnTheScreen();
  expect(screen.getByTestId("match-page-result")).toHaveTextContent("Won");
  expect(screen.getByText("Where you played")).toBeOnTheScreen();
});

test("a run of football without its match: no button", async () => {
  const fetchFn = await shown(FOOTBALL, null);
  await waitFor(() =>
    expect(fetchFn.mock.calls.some(([url]) => String(url).endsWith(MATCH))).toBe(true),
  );
  expect(screen.queryByTestId("activity-match")).toBeNull();
});

test("another sport, or the mode off: the match is never asked", async () => {
  const fetchFn = await shown(RUN, Response.json(SAVED));
  expect(fetchFn.mock.calls.some(([url]) => String(url).endsWith(MATCH))).toBe(false);
  expect(screen.queryByTestId("activity-match")).toBeNull();
  fetchSpy.mockRestore();
  switches.on = false;
  const off = await shown(FOOTBALL, Response.json(SAVED));
  expect(off.mock.calls.some(([url]) => String(url).endsWith(MATCH))).toBe(false);
  expect(screen.queryByTestId("activity-match")).toBeNull();
});
