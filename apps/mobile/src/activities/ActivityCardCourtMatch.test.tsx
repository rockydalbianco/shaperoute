import activity from "@shaperoute/shared-types/fixtures/activity.json";
import basket from "@shaperoute/shared-types/fixtures/court-match-request-basketball.json";
import tennis from "@shaperoute/shared-types/fixtures/court-match-request-tennis.json";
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

// «Match» on the card of a basketball, tennis or padel activity (TASK-552
// part D3/H3, ADR-0436): there once the API gives its match, and it opens
// its page; none for a run without a match (404, also a server without the
// route), for another sport, or while COURT_MATCHES_ON is off.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
const switches = { on: true };
jest.mock("../match/courtOn", () => ({
  get COURT_MATCHES_ON() {
    return switches.on;
  },
}));

const URL = "http://api";
const MINE = myDetails as MyDrawing;
const RUN = { ...activity, id: MINE.key } as unknown as ActivityDetail;
const BASKET = { ...RUN, activity: "basketball" } as unknown as ActivityDetail;
const TENNIS = { ...RUN, activity: "tennis" } as unknown as ActivityDetail;
const FOOTBALL = { ...RUN, activity: "football" } as unknown as ActivityDetail;
const DRAWING = `/me/activities/${MINE.key}/drawing`;
const MATCH = `/me/court-matches/${MINE.key}`;
const FOOTBALL_MATCH = `/me/matches/${MINE.key}`;
function saved(request: object, sport: string) {
  return {
    format: null,
    team: null,
    opponent: null,
    position: null,
    periods: [],
    events: [],
    sets: null,
    ...request,
    id: MINE.key,
    activity: sport,
    updated_at: "2026-12-16T19:10:00Z",
  };
}
const BASKET_SAVED = saved(basket, "basketball");
const TENNIS_SAVED = saved(tennis, "tennis");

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
    if (path === MATCH || path === FOOTBALL_MATCH) {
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

const asked = (fetchFn: jest.Mock, path: string) =>
  fetchFn.mock.calls.some(([url]) => String(url).endsWith(path));

afterEach(() => {
  fetchSpy?.mockRestore();
  switches.on = true;
});

test("basketball: «Match» opens its page, with the score and own points", async () => {
  await shown(BASKET, Response.json(BASKET_SAVED));
  await fireEvent.press(await screen.findByTestId("activity-court-match"));
  expect(await screen.findByTestId("court-match-page")).toBeOnTheScreen();
  expect(screen.getByTestId("court-match-page-points")).toBeOnTheScreen();
  expect(screen.queryByTestId("activity-match")).toBeNull();
});

test("tennis: «Match» opens its page, with the sets", async () => {
  await shown(TENNIS, Response.json(TENNIS_SAVED));
  await fireEvent.press(await screen.findByTestId("activity-court-match"));
  expect(screen.getByTestId("court-match-page-result")).toHaveTextContent("Won");
  expect(screen.getByTestId("court-match-page-set-3")).toHaveTextContent("7–6");
});

test("a run without its match, or a server without the route (404): no button", async () => {
  const fetchFn = await shown(BASKET, null);
  await waitFor(() => expect(asked(fetchFn, MATCH)).toBe(true));
  expect(screen.queryByTestId("activity-court-match")).toBeNull();
});

test("a match of another sport than the run's is not shown", async () => {
  const fetchFn = await shown(TENNIS, Response.json(BASKET_SAVED));
  await waitFor(() => expect(asked(fetchFn, MATCH)).toBe(true));
  expect(screen.queryByTestId("activity-court-match")).toBeNull();
});

test("football, another sport, or the switch off: the court match is never asked", async () => {
  const football = await shown(FOOTBALL, Response.json(BASKET_SAVED));
  expect(asked(football, MATCH)).toBe(false);
  expect(screen.queryByTestId("activity-court-match")).toBeNull();
  fetchSpy.mockRestore();
  const run = await shown(RUN, Response.json(BASKET_SAVED));
  expect(asked(run, MATCH)).toBe(false);
  fetchSpy.mockRestore();
  switches.on = false;
  const off = await shown(BASKET, Response.json(BASKET_SAVED));
  expect(asked(off, MATCH)).toBe(false);
  expect(screen.queryByTestId("activity-court-match")).toBeNull();
});
