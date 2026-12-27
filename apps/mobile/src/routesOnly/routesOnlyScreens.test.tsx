/**
 * The screens as the public app has them, for routes only: what the tests of
 * before, with the switch off, cannot see.
 */
import group from "@shaperoute/shared-types/fixtures/group.json";
import outing from "@shaperoute/shared-types/fixtures/group-outing.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  Drawing,
  GymPlanPosted,
  RunActivity,
  Session,
  StretchRoutinePosted,
} from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { type ReactNode, useState } from "react";
import { Alert, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { withOwnSports, sportChoices } from "../groups/GroupForm";
import { GroupRunPage } from "../groupRuns/GroupRunPage";
import { kindsOffered } from "../gear/GearEditor";
import { SharedSleep } from "../profile/SharedSleep";
import { ChooseScreen } from "../screens/ChooseScreen";
import { type Sport } from "../settings/sport";
import { useSport } from "../settings/useSport";
import { FollowsContext } from "../social/followsDoor";
import myPlan from "@shaperoute/shared-types/fixtures/my-plan-post.json";
import myRoutine from "@shaperoute/shared-types/fixtures/my-routine-post.json";
import { planPostKeyOf } from "../api/planPosts";
import { type DrawingChoice, NOT_CHOSEN } from "../api/drawings";
import { PlanPost } from "../feed/PlanPostTile";
import { RoutinePost } from "../feed/RoutinePostDetail";
import { shareMuwMessage } from "../settings/ShareMuwRow";
import { DrawingsContext, type DrawingsDoor } from "../social/drawingsDoor";
import { PublicRow } from "../social/PublicRow";
import { DrawingForm } from "../social/PublicParts";
import { OtherPosts } from "./OtherPosts";

jest.mock("./routesOnly", () => ({ ROUTES_ONLY: true }));
jest.mock("../api/planPosts", () => ({
  ...jest.requireActual("../api/planPosts"),
  planPostKeyOf: jest.fn(() => null),
}));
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

const PLAN = {
  ...DRAWING,
  id: myPlan.id,
  source: "plan",
  activity: null,
  plan: myPlan.plan,
};
const ROUTINE = {
  ...DRAWING,
  id: myRoutine.id,
  source: "routine",
  activity: null,
  routine: myRoutine.routine,
};

test("a plan and a routine open on their own pages, and say where they are deleted", async () => {
  const { fetchFn } = api({
    [MINE]: { drawings: [PLAN, ROUTINE], next: null, total: 2 },
  });
  await render(
    <SignedIn>
      <OtherPosts fetchFn={fetchFn} apiKey={null} />
    </SignedIn>,
  );
  await fireEvent.press(await screen.findByTestId("other-posts-open"));
  // Two rows of the same day, told apart.
  expect(screen.getByText(/^Workout plan · /)).toBeOnTheScreen();
  expect(screen.getByText(/^Stretching routine · /)).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId(`other-post-${PLAN.id}`));
  expect(screen.getByTestId("plan-detail")).toBeOnTheScreen();
  // Not posted from this phone, which has no key of it.
  expect(screen.getByTestId("plan-detail-elsewhere")).toBeOnTheScreen();
  expect(screen.queryByTestId("plan-detail-use")).toBeNull();
  await fireEvent.press(screen.getByTestId("plan-detail-close"));
  await fireEvent.press(screen.getByTestId(`other-post-${ROUTINE.id}`));
  expect(screen.getByTestId("routine-detail")).toBeOnTheScreen();
  expect(screen.getByTestId("routine-detail-elsewhere")).toBeOnTheScreen();
});

test("a plan deleted here leaves the list at once", async () => {
  jest.mocked(planPostKeyOf).mockReturnValue(myPlan.key);
  const asked = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const { fetchFn } = api({ [MINE]: { drawings: [PLAN], next: null, total: 1 } });
  await render(
    <SignedIn>
      <OtherPosts fetchFn={fetchFn} apiKey={null} />
    </SignedIn>,
  );
  await fireEvent.press(await screen.findByTestId("other-posts-open"));
  await fireEvent.press(screen.getByTestId(`other-post-${PLAN.id}`));
  await fireEvent.press(screen.getByTestId("plan-detail-delete"));
  const yes = asked.mock.calls[0][2]?.find(({ style }) => style === "destructive");
  await act(async () => yes?.onPress?.());
  expect(screen.queryByTestId("plan-detail")).toBeNull();
  expect(screen.queryByTestId("other-posts")).toBeNull();
  asked.mockRestore();
});

test("the row waits for the first post, behind pages of runs", async () => {
  const pages: Record<string, unknown> = {};
  for (let n = 0; n < 8; n += 1) {
    pages[n === 0 ? MINE : `${MINE}?cursor=${n}`] = {
      drawings: [
        n < 7
          ? { ...DRAWING, id: `run ${n}`, activity: "running" }
          : { ...DRAWING, id: "ski", activity: "skiing", title: "Powder day" },
      ],
      next: n < 7 ? String(n + 1) : null,
      total: 8,
    };
  }
  const { fetchFn } = api(pages);
  await render(
    <SignedIn>
      <OtherPosts fetchFn={fetchFn} apiKey={null} />
    </SignedIn>,
  );
  await fireEvent.press(await screen.findByTestId("other-posts-open"));
  expect(screen.getByText("Powder day")).toBeOnTheScreen();
});

const NOT_SHOWN =
  "The Feed shows runs and drawings only. Other activities stay in My activities.";

/** The form as a screen holds it: what is chosen comes back into it. */
function Held({
  activity,
  visibility = "everyone",
  published,
}: {
  activity: RunActivity;
  visibility?: "everyone" | "only_me";
  published?: boolean;
}) {
  const [choice, setChoice] = useState<DrawingChoice>({
    ...NOT_CHOSEN,
    activity,
    visibility,
  });
  return (
    <SignedIn>
      <Text testID="held">{`${choice.activity} ${choice.visibility}`}</Text>
      <DrawingForm
        choice={choice}
        onChoice={setChoice}
        items={[{ kind: "drawing" }]}
        photos={[]}
        onOrder={jest.fn()}
        onAddPhotos={jest.fn()}
        onRemovePhoto={jest.fn()}
        drawn={false}
        published={published}
      />
    </SignedIn>
  );
}

const tap = (name: string) => fireEvent.press(screen.getByRole("radio", { name }));
const held = () => screen.getByTestId("held").props.children;

test("back on Run, the form is again for who it was", async () => {
  await render(<Held activity="running" />);
  await tap("Bike");
  expect(held()).toBe("cycling only_me");
  await tap("Walk");
  await tap("Run");
  expect(held()).toBe("running everyone");
  // Chosen by hand in between, «Only me» stays.
  await tap("Bike");
  await tap("Only me");
  await tap("Run");
  expect(held()).toBe("running only_me");
});

test("no chip takes a post others see out of the Feed", async () => {
  await render(<Held activity="running" published />);
  expect(screen.getByRole("radio", { name: "Run" })).toBeOnTheScreen();
  for (const name of ["Bike", "Walk", "Paddle"]) {
    expect(screen.queryByRole("radio", { name })).toBeNull();
  }
});

test("a public ride of before may become a run, and go back", async () => {
  await render(<Held activity="cycling" published />);
  await tap("Run");
  expect(held()).toBe("running everyone");
  await tap("Bike");
  expect(held()).toBe("cycling everyone");
});

test("an old hike keeps its own chip after another is tapped", async () => {
  await render(<Held activity="hiking" visibility="only_me" />);
  await tap("Walk");
  await tap("Hike");
  expect(held()).toBe("hiking only_me");
});

test("«Edit post» of a public run: its chips never close it", async () => {
  const choose = jest.fn();
  const door = {
    choiceOf: async () => ({
      kind: "known" as const,
      choice: { ...NOT_CHOSEN, activity: "running" as const, visibility: "everyone" },
      photos: [],
      waiting: false,
    }),
    choose,
    photosOf: () => [],
    keepPhotoOf: () => true,
    removePhotoOf: () => {},
    orderOf: () => null,
    keepOrderOf: () => true,
  } as unknown as DrawingsDoor;
  await render(
    <SignedIn>
      <DrawingsContext.Provider value={door}>
        <PublicRow activityKey="a" drawn={false} />
      </DrawingsContext.Provider>
    </SignedIn>,
  );
  expect(await screen.findByRole("radio", { name: "Run" })).toBeOnTheScreen();
  expect(screen.queryByRole("radio", { name: "Bike" })).toBeNull();
  expect(choose).not.toHaveBeenCalled();
});

test("a plan and a routine of others are read, not taken", async () => {
  await render(
    <SignedIn>
      <PlanPost
        plan={myPlan.plan as unknown as GymPlanPosted}
        description={null}
        mine={false}
        drawingId="p"
        width={320}
      />
      <RoutinePost
        routine={myRoutine.routine as unknown as StretchRoutinePosted}
        description={null}
        mine={false}
        drawingId="r"
        width={320}
      />
    </SignedIn>,
  );
  for (const tile of ["plan-tile", "routine-tile"]) {
    expect(screen.getByTestId(tile)).toBeOnTheScreen();
  }
  await fireEvent.press(screen.getByTestId("plan-tile-open"));
  expect(screen.getByTestId("plan-detail")).toBeOnTheScreen();
  expect(screen.queryByTestId("plan-detail-use")).toBeNull();
  for (const gone of ["Use this plan", "Do this routine", "Save to my routines"]) {
    expect(screen.queryByText(gone)).toBeNull();
  }
});

test("«Share MuW» promises routes, not every sport", () => {
  expect(shareMuwMessage()).toBe(
    "Draw a heart or a word as a real route near you.\nhttps://getmuw.app",
  );
});

async function form(drawn: boolean, activity: "running" | "cycling" = "running") {
  const onChoice = jest.fn();
  await render(
    <SignedIn>
      <DrawingForm
        choice={{ ...NOT_CHOSEN, activity, visibility: "everyone" }}
        onChoice={onChoice}
        items={[{ kind: "drawing" }]}
        photos={[]}
        onOrder={jest.fn()}
        onAddPhotos={jest.fn()}
        onRemovePhoto={jest.fn()}
        drawn={drawn}
      />
    </SignedIn>,
  );
  return onChoice;
}

test("a run without a route told as a ride goes back to «Only me»", async () => {
  const onChoice = await form(false);
  expect(screen.queryByText(NOT_SHOWN)).toBeNull();
  await fireEvent.press(screen.getByRole("radio", { name: "Bike" }));
  expect(onChoice).toHaveBeenCalledWith(
    expect.objectContaining({ activity: "cycling", visibility: "only_me" }),
  );
});

test("a ride without a route says that no list here shows it", async () => {
  await form(false, "cycling");
  expect(screen.getByText(NOT_SHOWN)).toBeOnTheScreen();
});

test("a drawing stays for everyone, whatever it was followed with", async () => {
  const onChoice = await form(true);
  await fireEvent.press(screen.getByRole("radio", { name: "Bike" }));
  expect(onChoice).toHaveBeenCalledWith(
    expect.objectContaining({ activity: "cycling", visibility: "everyone" }),
  );
  expect(screen.queryByText(NOT_SHOWN)).toBeNull();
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
