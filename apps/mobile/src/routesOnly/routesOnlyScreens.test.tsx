/**
 * The screens as the public app has them, for routes only: what the tests of
 * before, with the switch off, cannot see.
 */
import group from "@shaperoute/shared-types/fixtures/group.json";
import outing from "@shaperoute/shared-types/fixtures/group-outing.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Drawing, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { withOwnSports, sportChoices } from "../groups/GroupForm";
import { GroupRunPage } from "../groupRuns/GroupRunPage";
import { kindsOffered } from "../gear/GearEditor";
import { SharedSleep } from "../profile/SharedSleep";
import { ChooseScreen } from "../screens/ChooseScreen";
import { type Sport } from "../settings/sport";
import { useSport } from "../settings/useSport";
import { FollowsContext } from "../social/followsDoor";
import { OtherPosts } from "./OtherPosts";

jest.mock("./routesOnly", () => ({ ROUTES_ONLY: true }));
jest.mock("../settings/useSport", () => ({ useSport: jest.fn(() => "run") }));

const API = "http://api";
const ME = (session as Session).user.public_id;
const sport = jest.mocked(useSport);

function SignedIn({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <FollowsContext.Provider
        value={{
          apiUrl: API,
          account: {
            state: { status: "signedIn", session: session as Session },
            sessionEnded: () => {},
          },
          openProfile: () => {},
        }}
      >
        {children}
      </FollowsContext.Provider>
    </SafeAreaProvider>
  );
}

/** A fetch that answers by address; what is not told is a 404. */
function api(told: Record<string, unknown>) {
  const reads: Record<string, string> = {};
  const sent: string[] = [];
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const path = url.replace(API, "");
    const asked = `${init?.method ?? "GET"} ${path}`;
    sent.push(asked);
    reads[asked] = (init?.headers as Record<string, string>)["X-MuW-Reads"];
    if (!(asked in told)) {
      return Response.json(
        { error: { code: "http_error", message: "Not found" } },
        { status: 404 },
      );
    }
    return told[asked] === null
      ? new Response(null, { status: 204 })
      : Response.json(told[asked]);
  });
  return { fetchFn: fetchFn as unknown as typeof fetch, reads, sent };
}

async function draw(chosen: Sport, label: string) {
  sport.mockReturnValue(chosen);
  await render(
    <SignedIn>
      <ChooseScreen
        status="From your position"
        denied={false}
        mode="gps"
        onMode={jest.fn()}
        searching={false}
        onPlace={jest.fn()}
        near={null}
        mapError={null}
        footer={<Text>Draw route</Text>}
        onRun={jest.fn()}
        runLabel={label}
      >
        <Text>Shapes</Text>
      </ChooseScreen>
    </SignedIn>,
  );
}

test("«Draw»: a run may go without a route", async () => {
  await draw("run", "Run without a route");
  expect(screen.getByRole("button", { name: "Run without a route" })).toBeOnTheScreen();
  expect(screen.getByText("Draw route")).toBeOnTheScreen();
});

test.each([
  ["bike", "Ride without a route"],
  ["walk", "Walk without a route"],
  ["paddle", "Paddle without a route"],
] as const)("«Draw» with %s: only a drawn route", async (chosen, label) => {
  await draw(chosen, label);
  expect(screen.queryByRole("button", { name: label })).toBeNull();
  expect(screen.getByText("Draw route")).toBeOnTheScreen();
});

test("a hike of a group without a route: no «Start» that starts nothing", async () => {
  const hike = { ...outing, activity: "hiking", i_am_going: true };
  const { fetchFn } = api({
    [`GET /group-runs/${outing.id}`]: hike,
    [`GET /groups/${outing.group_id}`]: { ...group, id: outing.group_id, me: "member" },
  });
  await render(
    <SignedIn>
      <GroupRunPage
        groupRunId={outing.id}
        onBack={jest.fn()}
        fetchFn={fetchFn}
        apiKey={null}
      />
    </SignedIn>,
  );
  expect(await screen.findByText(outing.title)).toBeOnTheScreen();
  expect(screen.queryByTestId("group-run-start")).toBeNull();
});

test("a group's sports of before can still be taken off", () => {
  const offered = sportChoices().map(({ activity }) => activity);
  expect(offered).toEqual(["walking", "running", "cycling", "paddling"]);
  expect(
    withOwnSports(sportChoices(), ["skiing", "running"]).map(
      ({ activity }) => activity,
    ),
  ).toEqual([...offered, "skiing"]);
});

test("gear: no paraglider to add, one already there keeps its kind", () => {
  expect(kindsOffered("shoes")).toContain("bike");
  expect(kindsOffered("shoes")).not.toContain("paraglider");
  expect(kindsOffered("paraglider")).toContain("paraglider");
});

const DRAWING = {
  id: "a71c4e0e-1111-4222-8333-444455556666",
  title: null,
  started_at: "2026-12-20T09:00:00Z",
  published_at: "2026-12-20T12:00:00Z",
  place: "Trento",
  shape: null,
  word: null,
  style: null,
  route_title: null,
  distance_m: 8_000,
  duration_s: 3_000,
  score: null,
  fidelity: null,
  track_preview: [],
} as unknown as Drawing;
const MINE = `GET /users/${ME}/drawings`;

test("«Other posts»: the ones no list shows, for their owner alone", async () => {
  const { fetchFn, reads } = api({
    [MINE]: {
      drawings: [
        { ...DRAWING, id: "ski", activity: "skiing", title: "Powder day" },
        { ...DRAWING, id: "run", activity: "running", title: "Morning run" },
      ],
      next: null,
      total: 2,
    },
  });
  await render(
    <SignedIn>
      <OtherPosts fetchFn={fetchFn} apiKey={null} />
    </SignedIn>,
  );
  await fireEvent.press(await screen.findByTestId("other-posts-open"));
  expect(screen.getByText("Powder day")).toBeOnTheScreen();
  expect(screen.queryByText("Morning run")).toBeNull();
  // Asked with everything the app can show: photos, plans, every sport.
  expect(reads[MINE].split(",")).toEqual(
    expect.arrayContaining(["skiing", "gym", "photos", "plans", "routines"]),
  );
});

test("no other posts, no row", async () => {
  const { fetchFn, sent } = api({
    [MINE]: { drawings: [{ ...DRAWING, activity: "running" }], next: null, total: 1 },
  });
  await render(
    <SignedIn>
      <OtherPosts fetchFn={fetchFn} apiKey={null} />
    </SignedIn>,
  );
  expect(sent).toEqual([MINE]);
  expect(screen.queryByTestId("other-posts")).toBeNull();
});

const SLEEP = `GET /users/${ME}/sleep`;
const NIGHT = { night: "2026-12-20", score: 80, asleep_min: 450, awake_min: 20 };

test("a night shared before can still be taken off the profile", async () => {
  const { fetchFn, sent } = api({ [SLEEP]: NIGHT, "DELETE /me/sleep/shared": null });
  await render(
    <SignedIn>
      <SharedSleep fetchFn={fetchFn} apiKey={null} />
    </SignedIn>,
  );
  await fireEvent.press(await screen.findByRole("button", { name: "Stop sharing" }));
  expect(sent).toContain("DELETE /me/sleep/shared");
  expect(screen.queryByTestId("shared-sleep")).toBeNull();
});

test("with no night shared, nothing about the sleep", async () => {
  const { fetchFn } = api({});
  await render(
    <SignedIn>
      <SharedSleep fetchFn={fetchFn} apiKey={null} />
    </SignedIn>,
  );
  expect(screen.queryByTestId("shared-sleep")).toBeNull();
});
